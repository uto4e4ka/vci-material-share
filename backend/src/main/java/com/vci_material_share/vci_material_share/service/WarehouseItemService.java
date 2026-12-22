package com.vci_material_share.vci_material_share.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.domain.*;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.vci_material_share.vci_material_share.Enum.ResponseEnum.UiStatus;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemMapper;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemPatchMapper;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemPhotoMapper;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class WarehouseItemService {

    private static final String WAREHOUSE_ITEM_NOT_FOUND_MESSAGE = "Позиция склада не найдена";
    private static final String UPDATE_WITH_DEALS_MESSAGE = "Нельзя изменить: по позиции есть активные сделки";
    private static final String DELETE_WITH_DEALS_MESSAGE = "Нельзя удалить: по позиции есть активные сделки";
    private static final String DELETE_WITH_ACTIVE_SELL_MESSAGE = "Сначала снимите лот или заявку на вывоз";

    private final SiteRepository siteRepository;
    private final DealRepository dealRepository;
    private final CategoryRepository categoryRepository;
    private final UserAccessValidator userAccessValidator;
    private final WarehousePhotoService warehousePhotoService;
    private final RequestItemRepository requestItemRepository;
    private final WarehouseItemRepository warehouseItemRepository;
    private final WarehouseItemPatchMapper warehouseItemPatchMapper;
    private final WarehouseItemPhotoRepository warehouseItemPhotoRepository;

    @Transactional
    public WarehouseItemResponseDto softDelete(String itemId, String keycloakId, String organizationId) {
        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        var context = userAccessValidator.resolveContext(organizationId, keycloakId);

        // уже удалённая позиция отсекается здесь же: 404
        warehouseItemRepository.lockForChange(UuidUtils.parseUuid(itemId, "warehouseItemId"));
        WarehousItem item = findWarehouseItemInContext(itemId, context);
        validateWarehouseDeals(item.getId(), DELETE_WITH_DEALS_MESSAGE);

        if (warehouseItemRepository.hasActiveSell(item.getId())) {
            throw new ConflictException(DELETE_WITH_ACTIVE_SELL_MESSAGE);
        }

        OffsetDateTime now = OffsetDateTime.now();
        item.setDeletedAt(now);
        item.setUpdatedAt(now);
        warehouseItemRepository.flush();

        return buildDtoWarehouseItem(item);
    }

    @Transactional
    public WarehouseItemResponseDto updateWarehouseItem(WarehouseItemUpdateRequestDto dto, String keycloakId,
                                                        String orgId,
                                                        String warehouseId) {

        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        var context = userAccessValidator.resolveContext(orgId, keycloakId);

        warehouseItemRepository.lockForChange(UuidUtils.parseUuid(warehouseId, "warehouseItemId"));
        WarehousItem item = findWarehouseItemInContext(warehouseId, context);
        validateWarehouseDeals(item.getId(), UPDATE_WITH_DEALS_MESSAGE);

        // валидации до изменений: не полагаемся на откат транзакции
        Category category = dto.getCategoryId() != null ? validateCategory(dto.getCategoryId()) : null;
        Site newSite = dto.getSiteId() != null ? validateSite(dto.getSiteId(), context, user) : null;

        warehouseItemPatchMapper.patch(dto, item);
        if (dto.isDescriptionPresent()) {
            item.setDescription(dto.getDescription());
        }
        if (dto.isStorageConditionsPresent()) {
            item.setStorageConditions(dto.getStorageConditions());
        }
        if (category != null) {
            item.setCategory(category);
        }
        if (newSite != null) {
            item.setSite(newSite);
        }
        if (dto.getPhotos() != null) {
            replacePhotos(item, dto.getPhotos(), context);
        }

        item.setUpdatedAt(OffsetDateTime.now());
        warehouseItemRepository.flush();
        return buildDtoWarehouseItem(item);
    }

    /**
     * Полная замена набора фотографий позиции.
     *
     * <p>Строки удаляются batch-запросом до вставки новых: Hibernate на flush
     * выполняет INSERT раньше DELETE, и при обычном {@code delete} новый набор
     * с теми же {@code sort_order} упирается в {@code uq_item_photos_order}.</p>
     *
     * <p>Файлы, которые остались в новом наборе, не трогаем; осиротевшие
     * удаляем из MinIO только после успешного коммита.</p>
     */
    private void replacePhotos(WarehousItem item, List<WarehouseItemPhotoRequestDto> photos, SiteContextDto context) {
        validatePhoto(photos, context);

        List<WarehouseItemPhoto> oldPhotos = warehouseItemPhotoRepository.findAllByItemId(item.getId());
        Set<String> keptUrls = photos.stream()
                .map(WarehouseItemPhotoRequestDto::getUrl)
                .collect(Collectors.toSet());

        String expectedPrefix = resolveExpectedPhotoPrefix(context);
        List<String> obsoleteUrls = oldPhotos.stream()
                .map(WarehouseItemPhoto::getUrl)
                .filter(url -> !keptUrls.contains(url))
                .filter(url -> isOwnedByContext(url, expectedPrefix))
                .distinct()
                .toList();

        if (!oldPhotos.isEmpty()) {
            warehouseItemPhotoRepository.deleteAllInBatch(oldPhotos);
        }
        warehouseItemPhotoRepository.saveAll(photos.stream()
                .map(photo -> WarehouseItemPhotoMapper.mapToEntity(item, photo))
                .toList());

        if (!obsoleteUrls.isEmpty()) {
            runAfterCommit(() -> obsoleteUrls.forEach(warehousePhotoService::removeFile));
        }
    }

    private void validatePhoto(List<WarehouseItemPhotoRequestDto> dto, SiteContextDto context) {
        if (dto == null || dto.isEmpty()) {
            throw new BusinessException("Нужна хотя бы одна фотография");
        }

        Set<String> urls = dto.stream()
                .map(WarehouseItemPhotoRequestDto::getUrl)
                .collect(Collectors.toSet());
        if (urls.size() != dto.size()) {
            throw new BusinessException("URL фотографий должны быть уникальными");
        }

        String expectedPrefix = resolveExpectedPhotoPrefix(context);

        dto.forEach(photo -> {
            if (!warehousePhotoService.fileExists(photo.getUrl())) {
                throw new NotFoundException("Photo with url: " + photo.getUrl() + " not found");
            }
            String objectName = warehousePhotoService.resolveObjectName(photo.getUrl());
            if (!objectName.startsWith(expectedPrefix)) {
                log.warn("Photo '{}' does not belong to current context '{}'", photo.getUrl(), expectedPrefix);
                throw new ForbiddenException("Фотография принадлежит другому пользователю или организации");
            }
        });

        Set<Short> photoSet = dto.stream()
                .map(WarehouseItemPhotoRequestDto::getSortOrder)
                .collect(Collectors.toSet());
        if (photoSet.size() != dto.size()) {
            throw new BusinessException("Значение SortOrder должны быть уникальными");
        }
        if (!photoSet.contains(Short.valueOf((short) 0))) {
            throw new BusinessException("SortOrder должен содержать 0");
        }
    }

    private boolean isOwnedByContext(String url, String expectedPrefix) {
        if (url == null || url.isBlank()) {
            return false;
        }
        try {
            String objectName = warehousePhotoService.resolveObjectName(url);
            return objectName != null && objectName.startsWith(expectedPrefix);
        } catch (RuntimeException e) {
            log.warn("Skip deleting photo '{}' during replacePhotos: cannot verify ownership", url, e);
            return false;
        }
    }

    private String resolveExpectedPhotoPrefix(SiteContextDto context) {
        return context.getOrganization() != null
                ? "products/organization/" + context.getOrganization().getId() + "/"
                : "products/user/" + context.getUser().getId() + "/";
    }

    private void runAfterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    action.run();
                } catch (RuntimeException e) {
                    log.warn("Не удалось удалить файлы фотографий после коммита", e);
                }
            }
        });
    }

    @Transactional
    public WarehouseItemResponseDto createNewWarehouseItem(WarehouseItemRequestDto warehouseItemRequestDto,
                                                           String keycloakId, String organizationId) {
        // Проверка юзера
        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        var context = userAccessValidator.resolveContext(organizationId, keycloakId);

        // Проверка фотографий
        validatePhoto(warehouseItemRequestDto.getPhotos(), context);

        // Проверка площадок
        Site site = validateSite(warehouseItemRequestDto.getSiteId(), context, user);

        // Проверка категорий
        Category category = validateCategory(warehouseItemRequestDto.getCategoryId());

        // Сохранение в бд
        WarehousItem item = warehouseItemRepository.saveAndFlush(WarehouseItemMapper
                .mapToEntity(warehouseItemRequestDto, category, site, context.getOrganization(), user));

        List<WarehouseItemPhoto> photos = warehouseItemPhotoRepository.saveAll(warehouseItemRequestDto
                .getPhotos().stream().map(photo -> WarehouseItemPhotoMapper.mapToEntity(item, photo)).toList());

        // Статус
        boolean hasActiveSell = false; // новая позиция
        UiStatus uiStatus = UiStatus.FREE;

        return WarehouseItemMapper.mapToDto(
                item,
                photos,
                hasActiveSell,
                uiStatus,
                warehouseItemRepository.hasActiveDeals(item.getId()),
                !warehouseItemRepository.hasActiveDeals(item.getId()),
                !hasActiveSell);
    }

    public WarehouseItemResponseDto getSingleWarehouseItem(String itemId,
                                                           String organizationId,
                                                           String keycloakId) {

        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        WarehousItem item = findWarehouseItemInContext(itemId, context);
        return buildDtoWarehouseItem(item);

    }

    public List<WarehouseItemResponseDto> getWarehouseItems(String organizationId, String keycloakId) {
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        List<WarehousItem> items;

        if (context.getOrganization() == null) {
            items = warehouseItemRepository.findAllByOwnerUserIdAndDeletedAtIsNull(context.getUser().getId());
        } else {
            items = warehouseItemRepository.findAllByOwnerOrganizationIdAndDeletedAtIsNull(
                    context.getOrganization().getId());
        }

        return items.stream().map(item -> buildDtoWarehouseItem(item)).toList();
    }

    private WarehouseItemResponseDto buildDtoWarehouseItem(WarehousItem item) {
        List<WarehouseItemPhoto> photos = warehouseItemPhotoRepository.findAllByItemId(item.getId());

        List<RequestItem> requestItems = requestItemRepository.findAllByWarehouseItemId(item.getId());

        Boolean hasActiveSell = warehouseItemRepository.hasActiveSell(item.getId());
        Boolean hasActiveDeals = warehouseItemRepository.hasActiveDeals(item.getId());
        boolean deleted = item.getDeletedAt() != null;

        return WarehouseItemMapper.mapToDto(
                item,
                photos,
                hasActiveSell,
                resolveStatus(requestItems),
                hasActiveDeals,
                !hasActiveDeals && !deleted,
                !hasActiveSell && !deleted);
    }

    public UiStatus resolveStatus(List<RequestItem> items) {
        if (items == null || items.isEmpty()) {
            return UiStatus.FREE;
        }

        // Оставляем только активные sell-позиции
        List<RequestItem> activeSells = items.stream()
                .filter(i -> i.getKind() == RequestKind.SELL)
                .filter(i -> i.getRequestStatus() == RequestStatus.ACTIVE)
                .toList();

        if (activeSells.isEmpty()) {
            return UiStatus.FREE;
        }

        // Если есть хоть одна активная sell с deadline_at — in_removal
        boolean hasDeadline = activeSells.stream()
                .anyMatch(i -> i.getRequest() != null
                        && i.getRequest().getDeadlineAt() != null);

        return hasDeadline
                ? UiStatus.IN_REMOVAL
                : UiStatus.IN_LOT;
    }

    private WarehousItem findWarehouseItemInContext(String warehouseItemId, SiteContextDto context) {
        WarehousItem warehousItem = findWarehouseItem(warehouseItemId);
        if (!isWarehouseItemInContext(warehousItem, context)) {
            log.warn("Warehouse item not found or not accessible: warehouseItemId='{}'", warehouseItemId);
            throw new NotFoundException(WAREHOUSE_ITEM_NOT_FOUND_MESSAGE);
        }
        return warehousItem;
    }

    private boolean isWarehouseItemInContext(WarehousItem item, SiteContextDto context) {
        if (context.getOrganization() != null) {
            return item.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(item.getOwnerOrganization().getId());
        }

        return item.getOwnerUser() != null
                && context.getUser().getId().equals(item.getOwnerUser().getId());
    }

    private WarehousItem findWarehouseItem(String warehouseItemId) {
        UUID parsedSiteId = UuidUtils.parseUuid(warehouseItemId, "warehouseItemId");

        WarehousItem item = warehouseItemRepository.findById(parsedSiteId)
                .orElseThrow(() -> new NotFoundException(WAREHOUSE_ITEM_NOT_FOUND_MESSAGE));
        if (item.getDeletedAt() != null) {
            log.warn("Warehouse item is deleted: warehouseItemId='{}'", item.getId());
            throw new NotFoundException(WAREHOUSE_ITEM_NOT_FOUND_MESSAGE);
        }
        return item;
    }

    private Site validateSite(String siteId, SiteContextDto context, User user) {
        Site site = siteRepository.findById(UuidUtils.parseUuid(siteId, "site_id"))
                .orElseThrow(
                        () -> new NotFoundException(Site.class.getSimpleName(), siteId));
        boolean ownerMatches = context.getOrganization() != null
                ? site.getOwnerOrganization() != null && site.getOwnerOrganization().equals(context.getOrganization())
                : site.getOwnerUser() != null && site.getOwnerUser().equals(user);
        if (!site.isActive() || !ownerMatches)
            throw new BusinessException("Выберите активную площадку");
        return site;
    }

    private Category validateCategory(Integer categoryId) {
        Category category = categoryRepository.findById(categoryId).orElseThrow(
                () -> new NotFoundException(Category.class.getSimpleName(),
                        categoryId.toString()));
        if (category.getChildren().size() != 0)
            throw new BusinessException("У категории не должно быть потомков");
        return category;
    }

    private void validateWarehouseDeals(UUID itemId, String message) {
        List<Deal> deals = dealRepository.findAllDealsByWarehouseIdAndDealStatus(itemId,
                List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED));
        if (deals.size() > 0)
            throw new ConflictException(message);
    }
}

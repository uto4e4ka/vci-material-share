package com.vci_material_share.vci_material_share.service;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import com.vci_material_share.vci_material_share.domain.*;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.Enum.ResponseEnum.UiStatus;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemMapper;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemPhotoMapper;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class WarehouseItemService {

    private static final String WAREHOUSE_ITEM_NOT_FOUND_MESSAGE = "Позиция склада не найдена";

    private final SiteRepository siteRepository;
    private final CategoryRepository categoryRepository;
    private final UserAccessValidator userAccessValidator;
    private final WarehousePhotoService warehousePhotoService;
    private final WarehouseItemRepository warehouseItemRepository;
    private final WarehouseItemPhotoRepository warehouseItemPhotoRepository;
    private final RequestItemRepository requestItemRepository;

    @Transactional
    public WarehouseItemResponseDto createNewWarehouseItem(WarehouseItemRequestDto warehouseItemRequestDto,
            String keycloakId, String organizationId) {
        // Проверка юзера
        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        var context = userAccessValidator.resolveContext(organizationId, keycloakId);

        // Проверка фотографий
        warehouseItemRequestDto.getPhotos().stream().forEach(photo -> {
            if (!warehousePhotoService.fileExists(photo.getUrl()))
                throw new NotFoundException("Photo with url: " + photo.getUrl() + " not found");
        });
        Set<Short> photoSet = warehouseItemRequestDto.getPhotos().stream()
                .map(WarehouseItemPhotoRequestDto::getSortOrder).collect(Collectors.toSet());
        if (photoSet.size() != warehouseItemRequestDto.getPhotos().stream()
                .map(WarehouseItemPhotoRequestDto::getSortOrder).toList().size())
            throw new BusinessException("Значение SortOrder должны быть уникальными");
        if (!photoSet.contains(Short.valueOf((short) 0)))
            throw new BusinessException("SortOrder должен содержать 0");

        // Проверка площадок
        Site site = siteRepository.findById(UuidUtils.parseUuid(warehouseItemRequestDto.getSiteId(), "site_id"))
                .orElseThrow(
                        () -> new NotFoundException(Site.class.getSimpleName(), warehouseItemRequestDto.getSiteId()));
        boolean ownerMatches = context.getOrganization() != null
                ? site.getOwnerOrganization() != null && site.getOwnerOrganization().equals(context.getOrganization())
                : site.getOwnerUser() != null && site.getOwnerUser().equals(user);
        if (!site.isActive() || !ownerMatches)
            throw new BusinessException("Выберите активную площадку");

        // Проверка категорий
        Category category = categoryRepository.findById(warehouseItemRequestDto.getCategoryId()).orElseThrow(
                () -> new NotFoundException(Category.class.getSimpleName(),
                        warehouseItemRequestDto.getCategoryId().toString()));
        if (category.getChildren().size() != 0)
            throw new BusinessException("У категории не должно быть потомков");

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
                                                            String keycloakId)
     {

         SiteContextDto context = userAccessValidator.resolveContext(organizationId,
         keycloakId);
         userAccessValidator.requireNotAdmin(context.getUser());

         WarehousItem item = findWarehouseItem(itemId);
         return buildDtoWarehouseItem(item);

     }

     public List<WarehouseItemResponseDto> getWarehouseItems(String organizationId, String keycloakId)
     {
         SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
         userAccessValidator.requireNotAdmin(context.getUser());

         List<WarehousItem> items;

         if (context.getUser() != null) {
             items = warehouseItemRepository.findAllByOwnerUserId(context.getUser().getId());
         }
         else {
             items = warehouseItemRepository.findAllByOwnerOrganizationId(context.getOrganization().getId());
         }

         return items.stream().map(item -> buildDtoWarehouseItem(item)).toList();
     }

     private WarehouseItemResponseDto buildDtoWarehouseItem(WarehousItem item)
     {
         List<WarehouseItemPhoto> photos = warehouseItemPhotoRepository.findAllByItemId(item.getId());

         List<RequestItem> requestItems = requestItemRepository.findAllByWarehouseItemId(item.getId());

         Boolean hasActiveSell = warehouseItemRepository.hasActiveSell(item.getId());
         Boolean hasActiveDeals = warehouseItemRepository.hasActiveDeals(item.getId());

         return WarehouseItemMapper.mapToDto(
                 item,
                 photos,
                 hasActiveSell,
                 resolveStatus(requestItems),
                 hasActiveDeals,
                 !hasActiveDeals,
                 !hasActiveSell);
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
            throw warehouseItemNotFound(warehouseItemId);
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

        return warehouseItemRepository.findById(parsedSiteId)
                .orElseThrow(() -> warehouseItemNotFound(warehouseItemId));
    }

    private NotFoundException warehouseItemNotFound(String warehouseItemId) {
        log.warn("Warehouse item not found or not accessible: warehouseItemId='{}'", warehouseItemId);
        return new NotFoundException(WAREHOUSE_ITEM_NOT_FOUND_MESSAGE);
    }
}

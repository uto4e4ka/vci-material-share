package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.*;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.mapper.RequestMapper;
import com.vci_material_share.vci_material_share.repository.DealRepository;
import com.vci_material_share.vci_material_share.repository.RequestItemRepository;
import com.vci_material_share.vci_material_share.repository.RequestRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.specification.RequestSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RequestService {

    private static final String EMPTY_ITEMS_MESSAGE = "Выберите хотя бы одну позицию";
    private static final String DUPLICATE_ITEM_MESSAGE = "Позиция уже выбрана";
    private static final String ITEM_UNAVAILABLE_MESSAGE = "Позиция недоступна для публикации";
    private static final String ITEM_ALREADY_IN_SELL_MESSAGE = "Позиция уже выставлена в другой продаже";
    private static final String INVALID_KIND_MESSAGE = "Недопустимый вид заявки";
    private static final String CHOOSE_PICKUP_METHOD_MESSAGE = "Выберите хотя бы один способ получения";
    private static final String PRICE_MESSAGE = "Укажите цену больше нуля";
    private static final String MIN_QUANTITY_MESSAGE = "Минимальная партия должна быть больше нуля и не больше остатка";
    private static final String MISSING_DESIRED_DATE_MESSAGE = "Укажите желаемую дату вывоза";
    private static final String DESIRED_DATE_WITHOUT_DEADLINE_MESSAGE =
            "Желаемая дата задаётся только вместе со сроком актуальности";
    private static final String DESIRED_DATE_AFTER_DEADLINE_MESSAGE = "Желаемая дата не может быть позже срока";
    private static final String DEADLINE_IN_PAST_MESSAGE = "Срок должен быть позже текущего момента";
    private static final String DESIRED_DATE_IN_PAST_MESSAGE =
            "Желаемая дата не может быть раньше сегодняшней";
    private static final String INVALID_DATE_FORMAT_MESSAGE = "Недопустимый формат даты";
    private static final String PATCH_DATES_MESSAGE = "Срок и даты после публикации изменить нельзя";
    private static final String FORBIDDEN_FIELD_MESSAGE = "Это поле изменить нельзя";
    private static final String REMOVAL_UNAVAILABLE_MESSAGE = "Заявка недоступна";
    private static final String LOT_UNAVAILABLE_MESSAGE = "Лот недоступен";
    private static final String REMOVAL_HAS_DEALS_MESSAGE = "Нельзя изменить: по заявке есть сделки";
    private static final String LOT_HAS_DEALS_MESSAGE = "Нельзя изменить: по лоту есть сделки";
    private static final String REMOVAL_HAS_ACTIVE_DEALS_MESSAGE =
            "Нельзя снять: по заявке есть активные сделки";
    private static final String LOT_HAS_ACTIVE_DEALS_MESSAGE =
            "Нельзя снять: по лоту есть активные сделки";

    private static final List<DealStatus> ACTIVE_DEAL_STATUSES = List.of(
            DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    private static final DateTimeFormatter DESIRED_TIME_FORMATTER =
            DateTimeFormatter.ofPattern("HH:mm").withResolverStyle(ResolverStyle.STRICT);

    private final UserAccessValidator userAccessValidator;
    private final RequestRepository requestRepository;
    private final RequestItemRepository requestItemRepository;
    private final DealRepository dealRepository;
    private final RequestMapper requestMapper;
    private final WarehouseItemRepository warehouseItemRepository;

    @Transactional
    public RequestResponseDto publicRequest(RequestRequestDto dto, String keycloakId, String orgId) {
        // Проверка юзера и контекста
        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        SiteContextDto context = userAccessValidator.resolveContext(orgId, keycloakId);

        // Вид заявки: через мастер публикуется только продажа. Даты превращают
        // продажу в заявку на вывоз, без них остаётся лот.
        RequestKind kind = RequestKind.fromString(dto.getKind());
        if (kind != RequestKind.SELL)
            throw new BusinessException(INVALID_KIND_MESSAGE);

        RemovalDates dates = resolveRemovalDates(dto);

        // Проверка способов получения: оба флага обязательны, хотя бы один true
        if (dto.getPickupAvailable() == null
                || dto.getDeliveryAvailable() == null
                || (!dto.getPickupAvailable() && !dto.getDeliveryAvailable()))
            throw new BusinessException(CHOOSE_PICKUP_METHOD_MESSAGE);

        // Проверка позиций
        Map<UUID, RequestItemRequestDto> itemsById = collectItems(dto.getItems());
        Map<UUID, WarehousItem> warehouseItems = findWarehouseItems(itemsById.keySet());

        // Валидации до изменений: не полагаемся на откат транзакции
        Map<UUID, BigDecimal> minQuantityByItemId = new LinkedHashMap<>();
        itemsById.forEach((itemId, itemDto) -> minQuantityByItemId.put(itemId,
                validateItemForPublication(warehouseItems.get(itemId), itemDto, context)));

        // Сохранение шапки и строк в одной транзакции
        Request request = requestRepository
                .saveAndFlush(requestMapper.mapToEntity(
                        dto,
                        user,
                        context.getOrganization(),
                        dates.deadlineAt(),
                        dates.desiredDate(),
                        dates.desiredTime()));

        List<RequestItem> items = itemsById.entrySet().stream()
                .map(entry -> requestMapper.mapItemToEntity(
                        entry.getValue(),
                        request,
                        warehouseItems.get(entry.getKey()),
                        minQuantityByItemId.get(entry.getKey())))
                .toList();

        List<RequestItem> savedItems = requestItemRepository.saveAll(items);

        return requestMapper.mapToDto(request, savedItems, Map.of(), false, false);
    }

    /**
     * Разбирает даты публикации: без {@code deadline_at} это лот, с ним —
     * заявка на вывоз. Форматы проверяются здесь, чтобы клиент получал
     * единый текст «Недопустимый формат даты» вместо ошибки Jackson.
     */
    private RemovalDates resolveRemovalDates(RequestRequestDto dto) {
        boolean hasDeadline = dto.getDeadlineAt() != null;
        boolean hasDesiredDate = dto.getDesiredDate() != null;
        boolean hasDesiredTime = dto.getDesiredTime() != null;

        if (!hasDeadline) {
            if (hasDesiredDate || hasDesiredTime)
                throw new BusinessException(DESIRED_DATE_WITHOUT_DEADLINE_MESSAGE);
            return new RemovalDates(null, null, null);
        }

        OffsetDateTime deadlineAt = parseDeadlineAt(dto.getDeadlineAt());
        if (!hasDesiredDate)
            throw new BusinessException(MISSING_DESIRED_DATE_MESSAGE);

        LocalDate desiredDate = parseDesiredDate(dto.getDesiredDate());
        LocalTime desiredTime = hasDesiredTime ? parseDesiredTime(dto.getDesiredTime()) : null;

        if (!deadlineAt.isAfter(OffsetDateTime.now()))
            throw new BusinessException(DEADLINE_IN_PAST_MESSAGE);

        if (desiredDate.isBefore(LocalDate.now()))
            throw new BusinessException(DESIRED_DATE_IN_PAST_MESSAGE);

        if (desiredDate.isAfter(deadlineAt.toLocalDate()))
            throw new BusinessException(DESIRED_DATE_AFTER_DEADLINE_MESSAGE);

        return new RemovalDates(deadlineAt, desiredDate, desiredTime);
    }

    private OffsetDateTime parseDeadlineAt(String value) {
        try {
            return OffsetDateTime.parse(value.trim(), DateTimeFormatter.ISO_OFFSET_DATE_TIME);
        } catch (DateTimeParseException e) {
            throw new BusinessException(INVALID_DATE_FORMAT_MESSAGE);
        }
    }

    private LocalDate parseDesiredDate(String value) {
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new BusinessException(INVALID_DATE_FORMAT_MESSAGE);
        }
    }

    private LocalTime parseDesiredTime(String value) {
        try {
            return LocalTime.parse(value.trim(), DESIRED_TIME_FORMATTER);
        } catch (DateTimeParseException e) {
            throw new BusinessException(INVALID_DATE_FORMAT_MESSAGE);
        }
    }

    private record RemovalDates(OffsetDateTime deadlineAt, LocalDate desiredDate, LocalTime desiredTime) {
    }

    public List<RequestResponseDto> getRequests(
            String kind,
            String type,
            String status,
            String keycloakId,
            String organizationId) {

        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);

        RequestKind kindEnum = RequestKind.fromString(kind.trim());
        if (kindEnum != RequestKind.SELL) {
            throw new BusinessException(INVALID_KIND_MESSAGE);
        }

        SaleType saleType = SaleType.fromString(type.trim());

        String normalizedStatus = status == null ? "all" : status.trim();
        RequestStatus requestStatus = null;
        if (!normalizedStatus.isBlank() && !"all".equalsIgnoreCase(normalizedStatus)) {
            requestStatus = RequestStatus.fromString(normalizedStatus);
        }

        Specification<Request> specs = RequestSpecification.filter(context, kindEnum, saleType, requestStatus);
        List<Request> requests = requestRepository.findAll(specs).stream()
                .sorted((a, b) -> {
                    int activeCompare = Boolean.compare(
                            b.getStatus() == RequestStatus.ACTIVE,
                            a.getStatus() == RequestStatus.ACTIVE
                    );
                    if (activeCompare != 0) {
                        return activeCompare;
                    }
                    int createdCompare = b.getCreatedAt().compareTo(a.getCreatedAt());
                    if (createdCompare != 0) {
                        return createdCompare;
                    }
                    return a.getId().compareTo(b.getId());
                })
                .toList();

        if (requests.isEmpty()) {
            return List.of();
        }

        List<UUID> requestIds = requests.stream().map(Request::getId).toList();

        Map<UUID, List<RequestItem>> itemsByRequestId = requestItemRepository
                .findByRequest_IdIn(requestIds)
                .stream()
                .collect(Collectors.groupingBy(i -> i.getRequest().getId()));

        List<UUID> allItemIds = itemsByRequestId.values().stream()
                .flatMap(List::stream)
                .map(RequestItem::getId)
                .toList();

        Map<UUID, BigDecimal> confirmedQtyByItemId = allItemIds.isEmpty()
                ? Map.of()
                : dealRepository.sumConfirmedQuantityBySellItemIds(allItemIds, DealStatus.CONFIRMED)
                .stream()
                .collect(Collectors.toMap(
                        DealRepository.ConfirmedQtyByItem::getItemId,
                        DealRepository.ConfirmedQtyByItem::getTotal));

        Set<UUID> withDeals = dealRepository.findRequestIdsWithAnyDeal(requestIds);
        Set<UUID> withActiveDeals = dealRepository.findRequestIdsWithActiveDeal(
                requestIds, ACTIVE_DEAL_STATUSES);

        return requests.stream()
                .map(r -> requestMapper.mapToDto(
                        r,
                        itemsByRequestId.getOrDefault(r.getId(), List.of()),
                        confirmedQtyByItemId,
                        withDeals.contains(r.getId()),
                        withActiveDeals.contains(r.getId())))
                .toList();
    }

    public RequestResponseDto getSingleRequest(String keycloakId, String organizationId, String id) {
        User user = userAccessValidator.requireActiveUser(keycloakId);
        userAccessValidator.requireNotAdmin(user);
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);

        Request request = findRequestSaleInContext(id, context);
        return requestBuilder(request);
    }

    private RequestResponseDto requestBuilder(Request request)
    {
        List<RequestItem> items = requestItemRepository.findByRequest_Id(request.getId());

        Map<UUID, BigDecimal> confirmedQtyByItemId = items.isEmpty()
                ? Map.of()
                : dealRepository.sumConfirmedQuantityBySellItemIds(
                        items.stream().map(RequestItem::getId).toList(), DealStatus.CONFIRMED)
                .stream()
                .collect(Collectors.toMap(
                        DealRepository.ConfirmedQtyByItem::getItemId,
                        DealRepository.ConfirmedQtyByItem::getTotal));

        boolean hasDeals = dealRepository.existsBySellItem_Request_Id(request.getId());
        boolean hasActiveDeals = dealRepository.existsBySellItem_Request_IdAndStatusIn(
                request.getId(), ACTIVE_DEAL_STATUSES);

        return requestMapper.mapToDto(request, items, confirmedQtyByItemId, hasDeals, hasActiveDeals);
    }

    /**
     * Разбирает строки запроса и отсекает повторяющиеся позиции: одна позиция
     * может входить в лот только один раз.
     */
    private Map<UUID, RequestItemRequestDto> collectItems(List<RequestItemRequestDto> itemDtos) {
        if (itemDtos == null || itemDtos.isEmpty())
            throw new BusinessException(EMPTY_ITEMS_MESSAGE);

        Map<UUID, RequestItemRequestDto> itemsById = new LinkedHashMap<>();
        for (RequestItemRequestDto itemDto : itemDtos) {
            UUID itemId = UuidUtils.parseUuid(itemDto.getWarehouseItemId(), "warehouse_item_id");
            if (itemsById.putIfAbsent(itemId, itemDto) != null)
                throw new BusinessException(DUPLICATE_ITEM_MESSAGE);
        }
        return itemsById;
    }

    private Map<UUID, WarehousItem> findWarehouseItems(Set<UUID> itemIds) {
        Map<UUID, WarehousItem> items = warehouseItemRepository.findAllById(itemIds).stream()
                .collect(Collectors.toMap(WarehousItem::getId, item -> item));

        // Несуществующая позиция неотличима от чужой/удалённой — 400
        if (items.size() != itemIds.size())
            throw new BusinessException(ITEM_UNAVAILABLE_MESSAGE);
        return items;
    }

    /**
     * Проверяет позицию и возвращает минимальную партию для строки лота.
     */
    private BigDecimal validateItemForPublication(WarehousItem item, RequestItemRequestDto itemDto,
            SiteContextDto context) {
        if (!isWarehouseItemInContext(item, context) || item.getDeletedAt() != null)
            throw new BusinessException(ITEM_UNAVAILABLE_MESSAGE);

        // Позиция не более чем в одной активной заявке (uq_item_one_active_request)
        if (warehouseItemRepository.hasActiveSell(item.getId()))
            throw new ConflictException(ITEM_ALREADY_IN_SELL_MESSAGE);

        if (itemDto.getPricePerUnit() == null || itemDto.getPricePerUnit().compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessException(PRICE_MESSAGE);

        BigDecimal minQuantity = resolveMinQuantity(itemDto);
        BigDecimal quantity = item.getQuantity() != null ? item.getQuantity() : BigDecimal.ZERO;
        if (minQuantity.compareTo(BigDecimal.ZERO) <= 0 || minQuantity.compareTo(quantity) > 0)
            throw new BusinessException(MIN_QUANTITY_MESSAGE);

        return minQuantity;
    }

    private BigDecimal resolveMinQuantity(RequestItemRequestDto itemDto) {
        return itemDto.getMinQuantity() != null
                ? BigDecimal.valueOf(itemDto.getMinQuantity())
                : BigDecimal.ONE;
    }

    private boolean isWarehouseItemInContext(WarehousItem item, SiteContextDto context) {
        if (context.getOrganization() != null) {
            return item.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(item.getOwnerOrganization().getId());
        }

        return item.getOwnerUser() != null
                && context.getUser().getId().equals(item.getOwnerUser().getId());
    }

    private Request findRequestSaleInContext(String id, SiteContextDto context) {
        UUID requestId = UuidUtils.parseUuid(id, "requestId");
        Request request = requestRepository.findById(requestId).orElse(null);
        if (request == null) {
            request = requestRepository.findOne(
                    RequestSpecification.filter(context, RequestKind.SELL, null, null)
                            .and((root, query, cb) -> cb.equal(root.get("id"), requestId)))
                    .orElse(null);
        }

        if (request == null || !isRequestInContext(request, context)
                || request.getKind() != RequestKind.SELL) {
            throw new NotFoundException(id + " not found");
        }

        return request;
    }

    private boolean isRequestInContext(Request request, SiteContextDto context) {
        if (context.getOrganization() != null) {
            return request.getOwnerOrganization() != null
                    && context.getOrganization().getId()
                            .equals(request.getOwnerOrganization().getId());
        }

        return request.getOwnerUser() != null
                && context.getUser().getId().equals(request.getOwnerUser().getId());
    }

    @Transactional
    public RequestResponseDto patchRequest(String requestId,
                                            List<RequestItemPatchDto> patch,
                                            String keycloakId,
                                            String organizationId) {

        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        requestRepository.lockForChange(UuidUtils.parseUuid(requestId, "requestId"));
        Request request = findRequestSaleInContext(requestId, context);
        boolean removal = isRemoval(request);

        if (request.getStatus() != RequestStatus.ACTIVE) {
            throw new ConflictException(removal ? REMOVAL_UNAVAILABLE_MESSAGE : LOT_UNAVAILABLE_MESSAGE);
        }

        if (dealRepository.existsBySellItem_Request_Id(request.getId())) {
            throw new ConflictException(removal ? REMOVAL_HAS_DEALS_MESSAGE : LOT_HAS_DEALS_MESSAGE);
        }

        List<RequestItemPatchDto> patches = patch != null ? patch : List.of();
        validatePatchFields(patches);

        if (!patches.isEmpty()) {
            Map<UUID, RequestItem> itemsById = requestItemRepository
                    .findByRequest_Id(request.getId())
                    .stream()
                    .collect(Collectors.toMap(RequestItem::getId, i -> i));

            for (RequestItemPatchDto p : patches) {
                if (p.getId() == null || !itemsById.containsKey(p.getId())) {
                    throw new BusinessException(FORBIDDEN_FIELD_MESSAGE);
                }

                RequestItem item = itemsById.get(p.getId());

                if (p.getPricePerUnit() != null
                        && p.getPricePerUnit().compareTo(BigDecimal.ZERO) <= 0) {
                    throw new BusinessException(PRICE_MESSAGE);
                }

                if (p.getMinQuantity() != null) {
                    if (p.getMinQuantity().compareTo(BigDecimal.ZERO) <= 0) {
                        throw new BusinessException(MIN_QUANTITY_MESSAGE);
                    }
                    BigDecimal stock = item.getWarehouseItem() != null
                            ? item.getWarehouseItem().getQuantity()
                            : null;
                    if (stock != null && p.getMinQuantity().compareTo(stock) > 0) {
                        throw new BusinessException(MIN_QUANTITY_MESSAGE);
                    }
                }
            }

            for (RequestItemPatchDto p : patches) {
                RequestItem item = itemsById.get(p.getId());
                if (p.getPricePerUnit() != null) {
                    item.setPricePerUnit(p.getPricePerUnit());
                }
                if (p.getMinQuantity() != null) {
                    item.setMinQuantity(p.getMinQuantity());
                }
            }
            requestItemRepository.saveAll(itemsById.values());
            request.setUpdatedAt(OffsetDateTime.now());
            requestRepository.saveAndFlush(request);
        }
        return requestBuilder(request);
    }

    private void validatePatchFields(List<RequestItemPatchDto> patches) {
        for (RequestItemPatchDto patch : patches) {
            if (patch == null) {
                throw new BusinessException(FORBIDDEN_FIELD_MESSAGE);
            }
            if (patch.hasDateFields()) {
                throw new BusinessException(PATCH_DATES_MESSAGE);
            }
            if (patch.hasForbiddenFields()) {
                throw new BusinessException(FORBIDDEN_FIELD_MESSAGE);
            }
        }
    }

    @Transactional
    public RequestResponseDto cancelRequest(String requestId,
                                            String keycloakId,
                                            String organizationId) {

        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        requestRepository.lockForChange(UuidUtils.parseUuid(requestId, "requestId"));
        Request request = findRequestSaleInContext(requestId, context);
        boolean removal = isRemoval(request);

        if (request.getStatus() != RequestStatus.ACTIVE) {
            throw new ConflictException(removal ? REMOVAL_UNAVAILABLE_MESSAGE : LOT_UNAVAILABLE_MESSAGE);
        }

        boolean hasActiveDeals = dealRepository.existsBySellItem_Request_IdAndStatusIn(
                request.getId(), ACTIVE_DEAL_STATUSES);
        if (hasActiveDeals) {
            throw new ConflictException(removal
                    ? REMOVAL_HAS_ACTIVE_DEALS_MESSAGE
                    : LOT_HAS_ACTIVE_DEALS_MESSAGE);
        }

        request.setStatus(RequestStatus.CANCELLED);
        request.setUpdatedAt(OffsetDateTime.now());
        requestRepository.saveAndFlush(request);

        requestItemRepository.updateStatusByRequestId(request.getId(), RequestStatus.CANCELLED);

        return requestBuilder(request);
    }

    private boolean isRemoval(Request request) {
        return request.getDeadlineAt() != null
                || request.getDesiredDate() != null
                || request.getDesiredTime() != null;
    }

}

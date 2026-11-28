package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.mapper.RequestMapper;
import com.vci_material_share.vci_material_share.repository.DealRepository;
import com.vci_material_share.vci_material_share.repository.RequestItemRepository;
import com.vci_material_share.vci_material_share.repository.RequestRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.specification.RequestSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class RequestService {

    private final UserAccessValidator userAccessValidator;
    private final RequestRepository requestRepository;
    private final RequestItemRepository requestItemRepository;
    private final DealRepository dealRepository;
    private final RequestMapper requestMapper;

    public List<RequestResponseDto> getRequests(String kind, String type, String status,
                                                String keycloakId, String organizationId) {
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        RequestKind kindEnum = RequestKind.fromString(kind.trim());
        SaleType saleType = SaleType.fromString(type.trim());

        status = status.trim();

        RequestStatus requestStatus = null;

        if (!status.equals("all") && !status.isBlank()) {
            requestStatus = RequestStatus.fromString(status);
        }

        Specification<Request> specs = RequestSpecification.filter(context, kindEnum, saleType, requestStatus);
        List<Request> requests = requestRepository.findAll(specs);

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
                : dealRepository.sumConfirmedQuantityBySellItemIds(allItemIds, DealStatus.CONFIRMED).stream()
                .collect(Collectors.toMap(
                        DealRepository.ConfirmedQtyByItem::getItemId,
                        DealRepository.ConfirmedQtyByItem::getTotal));

        Set<UUID> withDeals = dealRepository.findRequestIdsWithAnyDeal(requestIds);
        Set<UUID> withActiveDeals = dealRepository.findRequestIdsWithActiveDeal(requestIds, List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED));

        return requests.stream()
                .map(r -> requestMapper.mapToDto(
                        r,
                        itemsByRequestId.getOrDefault(r.getId(), List.of()),
                        confirmedQtyByItemId,
                        withDeals.contains(r.getId()),
                        withActiveDeals.contains(r.getId())))
                .toList();

    }

    public RequestResponseDto getSingleRequest(String keycloakId, String organizationId, String id)
    {
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        Request request = findRequestSaleInContext(id, context);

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
                request.getId(),
                List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED));

        return requestMapper.mapToDto(request, items, confirmedQtyByItemId, hasDeals, hasActiveDeals);
    }

    private Request findRequestSaleInContext(String id, SiteContextDto context)
    {
        Request request = requestRepository.findById(UuidUtils.parseUuid(id, "requestId"))
                .orElseThrow(() -> new NotFoundException(id + " not found"));

        if (!isRequestInContext(request, context) || request.getKind() != RequestKind.SELL){
            throw new NotFoundException(id + " not found");
        }

        return request;
    }

    private boolean isRequestInContext(Request request, SiteContextDto context)
    {
        if (context.getOrganization() != null) {
            return request.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(request.getOwnerOrganization().getId());
        }

        return request.getOwnerUser() != null
                && context.getUser().getId().equals(request.getOwnerUser().getId());
    }

}

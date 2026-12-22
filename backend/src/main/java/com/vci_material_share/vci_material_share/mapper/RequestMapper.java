package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.RequestItemDto;
import com.vci_material_share.vci_material_share.dto.request.RequestItemRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class RequestMapper {

    public Request mapToEntity(RequestRequestDto dto, User user, Organization org,
            OffsetDateTime deadlineAt, LocalDate desiredDate, LocalTime desiredTime) {
        Request.RequestBuilder builder = Request.builder();
        if (org != null) {
            builder.ownerOrganization(org);
        } else {
            builder.ownerUser(user);
        }

        return builder
                .kind(RequestKind.fromString(dto.getKind()))
                .createdBy(user)
                .status(RequestStatus.ACTIVE)
                .pickupAvailable(dto.getPickupAvailable())
                .deliveryAvailable(dto.getDeliveryAvailable())
                .deadlineAt(deadlineAt)
                .desiredDate(desiredDate)
                .desiredTime(desiredTime)
                .updatedAt(OffsetDateTime.now())
                .build();
    }

    /**
     * Строка лота: вид и статус копируются из шапки, количество и единица
     * берутся из позиции Склада и в строке не хранятся.
     */
    public RequestItem mapItemToEntity(RequestItemRequestDto dto, Request request, WarehousItem item,
            BigDecimal minQuantity) {
        return RequestItem.builder()
                .request(request)
                .kind(request.getKind())
                .requestStatus(request.getStatus())
                .warehouseItem(item)
                .pricePerUnit(dto.getPricePerUnit())
                .minQuantity(minQuantity)
                .build();
    }

    public RequestResponseDto mapToDto(
            Request request,
            List<RequestItem> items,
            Map<UUID, BigDecimal> confirmedQtyByItemId, // request_item.id -> Σ confirmed
            boolean hasDeals,
            boolean hasActiveDeals) {

        return RequestResponseDto.builder()
                .id(request.getId())
                .kind(request.getKind())
                .status(request.getStatus())
                .saleType(request.getDeadlineAt() == null ? SaleType.LOT : SaleType.REMOVAL)
                .ownerUserId(request.getOwnerUser() != null
                        ? request.getOwnerUser().getId()
                        : null)
                .ownerOrgId(request.getOwnerOrganization() != null
                        ? request.getOwnerOrganization().getId()
                        : null)
                .createdBy(request.getCreatedBy().getId())
                .createdAt(request.getCreatedAt().toString())
                .updatedAt(request.getUpdatedAt().toString())
                .pickupAvailable(Boolean.TRUE.equals(request.getPickupAvailable()))
                .deliveryAvailable(Boolean.TRUE.equals(request.getDeliveryAvailable()))
                // timestamptz отдаём в UTC по контракту заявки на вывоз.
                .deadlineAt(request.getDeadlineAt() == null
                        ? null
                        : request.getDeadlineAt().toInstant().toString())
                .desiredDate(request.getDesiredDate() == null
                        ? null
                        : request.getDesiredDate().toString())
                .desiredTime(request.getDesiredTime() == null
                        ? null
                        : request.getDesiredTime().toString())
                .hasDeals(hasDeals)
                .hasActiveDeals(hasActiveDeals)
                .items(items.stream()
                        .map(i -> mapItemToDto(i, confirmedQtyByItemId))
                        .toList())
                .build();
    }

    private RequestItemDto mapItemToDto(RequestItem item,
            Map<UUID, BigDecimal> confirmedQtyByItemId) {
        WarehousItem w = item.getWarehouseItem();
        BigDecimal confirmed = confirmedQtyByItemId.getOrDefault(item.getId(), BigDecimal.ZERO);
        BigDecimal quantity = w.getQuantity() != null ? w.getQuantity() : BigDecimal.ZERO;

        return RequestItemDto.builder()
                .id(item.getId())
                .warehouseItemId(w.getId())
                .pricePerUnit(item.getPricePerUnit())
                .minQuantity(item.getMinQuantity())
                .title(w.getTitle())
                .quantity(quantity)
                .unit(w.getUnit())
                .freeQuantity(w.getDeletedAt() == null ? quantity.subtract(confirmed) : BigDecimal.ZERO)
                .siteId(w.getSite() != null ? w.getSite().getId() : null)
                .siteName(w.getSite() != null ? w.getSite().getName() : null)
                .build();
    }

}

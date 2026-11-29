package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.dto.request.RequestItemDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class RequestMapper {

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
                        ? request.getOwnerUser().getId() : null)
                .ownerOrgId(request.getOwnerOrganization() != null
                        ? request.getOwnerOrganization().getId() : null)
                .createdBy(request.getCreatedBy().getId())
                .createdAt(request.getCreatedAt().toString())
                .updatedAt(request.getUpdatedAt().toString())
                .pickupAvailable(Boolean.TRUE.equals(request.getPickupAvailable()))
                .deliveryAvailable(Boolean.TRUE.equals(request.getDeliveryAvailable()))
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
                .freeQuantity(quantity.subtract(confirmed))
                .siteId(w.getSite() != null ? w.getSite().getId() : null)
                .siteName(w.getSite() != null ? w.getSite().getName() : null)
                .build();
    }

}

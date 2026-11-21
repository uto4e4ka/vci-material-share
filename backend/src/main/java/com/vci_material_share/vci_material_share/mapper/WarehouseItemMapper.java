package com.vci_material_share.vci_material_share.mapper;

import java.util.List;

import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;

public class WarehouseItemMapper {
    public static WarehouseItemResponseDto mapToDto(WarehousItem warehousItem, List<WarehouseItemPhoto> photos, ) {
        return WarehouseItemResponseDto.builder()
                .id(warehousItem.getId().toString())
                .ownerUserId(
                        warehousItem.getOwnerUser() != null ? warehousItem.getOwnerUser().getId().toString() : null)
                .ownerOrganizationId(warehousItem.getOwnerOrganization() != null
                        ? warehousItem.getOwnerOrganization().getId().toString()
                        : null)
                .createdBy(warehousItem.getCreatedBy().getId().toString())
                .categoryId(warehousItem.getCategory().getId())
                .categoryName(warehousItem.getCategory().getName())
                .siteId(warehousItem.getSite().getId().toString())
                .siteName(warehousItem.getSite().getName())
                .siteIsActive(warehousItem.getSite().isActive())
                .title(warehousItem.getTitle())
                .description(warehousItem.getDescription()) // строка или null || вроде как null нормально парсится в
                                                            // json?
                .condition(warehousItem.getCondition().toString())
                .quantity(warehousItem.getQuantity())
                .unit(warehousItem.getUnit())
                .lengthCm(warehousItem.getLengthCm())
                .widthCm(warehousItem.getWidthCm())
                .heightCm(warehousItem.getHeightCm())
                .weightPerUnitKg(warehousItem.getWeightPerUnitKg())
                .volumePerUnitM3(warehousItem.getVolumePerUnitM3())
                .storageConditions(warehousItem.getStorageConditions()) // строка или null
                .loadingRequired(warehousItem.isLoadingRequired())
                .unloadingRequired(warehousItem.isUnloadingRequired())
                .photos(photos.stream().map(photo -> WarehouseItemPhotoDto.builder()
                        .id(photo.getId().toString())
                        .url(photo.getUrl())
                        .sortOrder(photo.getSortOrder())
                        .build()).toList()) // заглушка/плейсхолдер
                .deletedAt(warehousItem.getDeletedAt() != null ? warehousItem.getDeletedAt().toString() : null)
                .createdAt(warehousItem.getCreatedAt().toString())
                .updatedAt(warehousItem.getUpdatedAt().toString())
                // .uiStatus() // нет активной request_items по позиции — free; active sell без deadline_at —
                //             // in_lot; active sell с deadline_at — in_removal. kind = buy не учитывается.
                // .uiStatusLabel()
                // .hasActiveSell()
                // .hasActiveDeals()
                // .canEdit()
                // .canDelete()
                .build();
    }
}

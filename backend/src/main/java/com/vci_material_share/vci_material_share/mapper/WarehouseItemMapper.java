package com.vci_material_share.vci_material_share.mapper;

import java.util.List;

import com.vci_material_share.vci_material_share.Enum.ResponseEnum.UiStatus;
import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.domain.enum_custom.ItemCondition;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;

public class WarehouseItemMapper {
    public static WarehousItem mapToEntity(
            WarehouseItemRequestDto dto,
            Category category,
            Site site,
            Organization org,
            User user) {
        WarehousItem.WarehousItemBuilder builder = WarehousItem.builder();

        if (org != null) {
            builder.ownerOrganization(org);
        } else {
            builder.ownerUser(user);
        }
        return builder.category(category)
                .createdBy(user)
                .title(dto.getTitle())
                .description(dto.getDescription())
                .condition(ItemCondition.fromString(dto.getCondition()))
                .quantity(dto.getQuantity())
                .unit(Unit.fromString(dto.getUnit()))
                .lengthCm(dto.getLengthCm())
                .widthCm(dto.getWidthCm())
                .heightCm(dto.getHeightCm())
                .weightPerUnitKg(dto.getWeightPerUnitKg())
                .volumePerUnitM3(dto.getVolumePerUnitM3())
                .site(site)
                .storageConditions(dto.getStorageConditions())
                .loadingRequired(Boolean.TRUE.equals(dto.getLoadingRequired()))
                .unloadingRequired(Boolean.TRUE.equals(dto.getUnloadingRequired()))
                .build();
    }

    public static WarehouseItemResponseDto mapToDto(
            WarehousItem warehousItem,
            List<WarehouseItemPhoto> photos,
            boolean hasActiveSell,
            UiStatus uiStatus,
            boolean hasActiveDeals,
            boolean canEdit,
            boolean canDelete
        ) {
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
                .uiStatus(uiStatus.name().toLowerCase()) // нет активной request_items по позиции — free; active sell
                                                         // без
                // deadline_at —
                // in_lot; active sell с deadline_at — in_removal. kind = buy не учитывается.
                .uiStatusLabel(uiStatus.getUiStatusLable())
                .hasActiveSell(hasActiveSell)
                .hasActiveDeals(hasActiveDeals)
                .canEdit(canEdit)
                .canDelete(canDelete)
                .build();
    }
}

package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;

public class WarehouseItemPhotoMapper {
    public static WarehouseItemPhoto mapToEntity(WarehousItem item, WarehouseItemPhotoRequestDto dto){
        return WarehouseItemPhoto.builder()
        .item(item)
        .url(dto.getUrl())
        .sortOrder(dto.getSortOrder())
        .build();
    }
}

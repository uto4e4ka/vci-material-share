package com.vci_material_share.vci_material_share.service;

import java.util.UUID;

import org.springframework.stereotype.Service;

import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class WarehouseItemService {

    private static final String WAREHOUSE_ITEM_NOT_FOUND_MESSAGE = "Позиция склада не найдена";

    private final WarehouseItemRepository warehouseItemRepository;
    private final UserAccessValidator userAccessValidator;

    // public WarehouseItemResponseDto getSingleWarehouseItem(String itemId, String organizationId, String keycloakId)
    // {
    //     SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
    //     userAccessValidator.requireNotAdmin(context.getUser());

    //     WarehousItem item = findWarehouseItem(itemId);
    //     //а теперь в dto это надо, ща
    // }

    private WarehousItem findWarehouseItemInContext(String warehouseItemId, SiteContextDto context) {
        WarehousItem warehousItem = findWarehouseItem(warehouseItemId);
        if (!isWarehouseItemInContext(warehousItem, context)) {
            throw warehouseItemNotFound(warehouseItemId);
        }
        return warehousItem;
    }

    private boolean isWarehouseItemInContext(WarehousItem item, SiteContextDto context)
    {
        if (context.getOrganization() != null)
        {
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

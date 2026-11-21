package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WarehouseItemService {

    private final WarehouseItemRepository warehouseItemRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository organizationMemberRepository;

    private static final String WAREHOUSE_ITEM_NOT_FOUND_MESSAGE = "Позиция склада не найдена";


    private static final String NO_ACCESS_MESSAGE = "Нет доступа";

    // public WarehouseItemResponseDto getSingleWarehouseItem(String itemId, String organizationId, String keycloakId)
    // {
    //     SiteContextDto context = resolveContext(organizationId, keycloakId);
    //     requireNotAdmin(context.getUser());

    //     WarehousItem item = findWarehouseItem(itemId);
    //     //а теперь в dto это надо, ща
    // }

    private SiteContextDto resolveContext(String organizationId, String keycloakId) {

        if (organizationId == null || organizationId.isBlank()) {
            return new SiteContextDto(null, loadActiveUser(keycloakId));
        }

        UUID parsedOrganizationId = UuidUtils.parseUuid(organizationId, "organizationId");
        User user = loadActiveUser(keycloakId);

        Organization organization = organizationRepository.findById(parsedOrganizationId)
                .orElseThrow(() -> new ForbiddenException(NO_ACCESS_MESSAGE));
        if (organization.getBlockedAt() != null) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        if (!organizationMemberRepository
                .existsByIdOrganizationIdAndIdUserId(parsedOrganizationId, user.getId())) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }

        return new SiteContextDto(organization, user);
    }

    private User loadActiveUser(String keycloakId) {
        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));
        if (user.getBlockedAt() != null) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        return user;
    }

    private void requireNotAdmin(User user) {
        if (user.isAdmin()) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
    }

    private WarehousItem findWarehouseItemInContext(String warehouseItemId, SiteContextDto context) {
        WarehousItem warehousItem = findWarehouseItem(warehouseItemId);
        if (!isWarehouseItemInContext(warehousItem, context)) {
            throw warehouseItemNotFound();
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
                .orElseThrow(this::warehouseItemNotFound);
    }

    private NotFoundException warehouseItemNotFound() {
        return new NotFoundException(WAREHOUSE_ITEM_NOT_FOUND_MESSAGE);
    }
}

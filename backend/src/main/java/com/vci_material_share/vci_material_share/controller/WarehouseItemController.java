package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.service.WarehouseItemService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/warehouse/items")
public class WarehouseItemController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final WarehouseItemService warehouseItemService;

    private String requireKeycloakId(Jwt jwt) {
        if (jwt == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Отсутствует токен");
        }
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        return keycloakId;
    }

    private WarehouseItemResponseDto GetSingleWarehouseItem(
            @RequestParam String itemId,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt)
    {
        return warehouseItemService.getSingleWarehouseItem(itemId, organizationId, requireKeycloakId(jwt));
    }

    // private List<WarehouseItemResponseDto> GetWarehouseItems(
    //         @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
    //         @AuthenticationPrincipal Jwt jwt)
    // {

    // }

}

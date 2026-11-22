package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehouseItemService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/warehouse/items")
public class WarehouseItemController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final WarehouseItemService warehouseItemService;
    private final UserAccessValidator userAccessValidator;

    // private WarehouseItemResponseDto GetSingleWarehouseItem(
    // @RequestParam String itemId,
    // @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String
    // organizationId,
    // @AuthenticationPrincipal Jwt jwt)
    // {
    // return warehouseItemService.getSingleWarehouseItem(itemId, organizationId,
    // userAccessValidator.requireKeycloakId(jwt));
    // }

    // private List<WarehouseItemResponseDto> GetWarehouseItems(
    // @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String
    // organizationId,
    // @AuthenticationPrincipal Jwt jwt)
    // {

    // }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WarehouseItemResponseDto createWarehouseItem(
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WarehouseItemRequestDto warehouseItemRequestDto) {
        return warehouseItemService.createNewWarehouseItem(warehouseItemRequestDto,
                userAccessValidator.requireKeycloakId(jwt), orgId);
    }
}

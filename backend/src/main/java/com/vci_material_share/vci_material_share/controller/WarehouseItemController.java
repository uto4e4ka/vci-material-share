package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehouseItemService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/warehouse/items")
public class WarehouseItemController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final WarehouseItemService warehouseItemService;
    private final UserAccessValidator userAccessValidator;

    @GetMapping("/{id}")
     private WarehouseItemResponseDto GetSingleWarehouseItem(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt)
     {
        return warehouseItemService.getSingleWarehouseItem(
                id,
                organizationId,
                userAccessValidator.requireKeycloakId(jwt));
     }

    @GetMapping
     private List<WarehouseItemResponseDto> GetWarehouseItems(
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String
            organizationId,
            @AuthenticationPrincipal Jwt jwt)
     {
         return warehouseItemService.getWarehouseItems(
                 organizationId,
                 userAccessValidator.requireKeycloakId(jwt));
     }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WarehouseItemResponseDto createWarehouseItem(
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WarehouseItemRequestDto warehouseItemRequestDto) {
        return warehouseItemService.createNewWarehouseItem(warehouseItemRequestDto,
                userAccessValidator.requireKeycloakId(jwt), orgId);
    }

    @PatchMapping("/{id}")
    public WarehouseItemResponseDto updateWarehouseItem(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WarehouseItemUpdateRequestDto warehouseItemUpdateRequestDto) {
        return warehouseItemService.updateWarehouseItem(warehouseItemUpdateRequestDto,
                userAccessValidator.requireKeycloakId(jwt), orgId, id);
    }

    @DeleteMapping("/{id}")
    public WarehouseItemResponseDto softDelete(
        @PathVariable String id,
        @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
        @AuthenticationPrincipal Jwt jwt
    ){
        return warehouseItemService.softDelete(id, userAccessValidator.requireKeycloakId(jwt), orgId);
    }
}

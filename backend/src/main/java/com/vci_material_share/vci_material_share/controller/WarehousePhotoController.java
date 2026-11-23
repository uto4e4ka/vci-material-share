package com.vci_material_share.vci_material_share.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.vci_material_share.vci_material_share.dto.warehouse.WarehousePhotoResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehousePhotoService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/warehouse/photos")
@RequiredArgsConstructor
public class WarehousePhotoController {

    private final WarehousePhotoService warehousePhotoService;
    private final UserAccessValidator userAccessValidator;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public WarehousePhotoResponseDto savePhoto(
            @RequestParam("file") MultipartFile file,
            @RequestHeader(value = "X-Organization-Id", required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return warehousePhotoService.createPhoto(file, userAccessValidator.requireKeycloakId(jwt), organizationId);
    }
}

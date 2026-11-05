package com.vci_material_share.vci_material_share.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.service.SiteService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/sites")
public class SiteController {
    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final SiteService siteService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SiteResponseDto createSite(
            @Valid @RequestBody SiteRequestDto dto,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.createSite(dto, organizationId, requireKeycloakId(jwt));
    }

    @GetMapping("/{id}")
    public SiteResponseDto getSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.getSiteById(id, organizationId, requireKeycloakId(jwt));
    }

    @PatchMapping("/{id}")
    public SiteResponseDto updateSiteById(
            @PathVariable String id,
            @Valid @RequestBody UpdateSiteRequestDto dto,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.updateSiteById(id, dto, organizationId, requireKeycloakId(jwt));
    }

    @DeleteMapping("/{id}")
    public SiteResponseDto deleteSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.deleteSiteById(id, organizationId, requireKeycloakId(jwt));
    }

    @PostMapping("/{id}/activate")
    public SiteResponseDto activateSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.activateSiteById(id, organizationId, requireKeycloakId(jwt));
    }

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
}

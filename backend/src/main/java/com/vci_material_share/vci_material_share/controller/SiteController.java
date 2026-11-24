package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteSortRequested;
import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteStatusRequested;
import com.vci_material_share.vci_material_share.dto.site.*;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import com.vci_material_share.vci_material_share.service.SiteService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/sites")
public class SiteController {
    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final SiteService siteService;
    private final UserAccessValidator userAccessValidator;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SiteResponseDto createSite(
            @Valid @RequestBody SiteRequestDto dto,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.createSite(dto, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @GetMapping("/{id}")
    public SiteResponseDto getSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.getSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @PatchMapping("/{id}")
    public SiteResponseDto updateSiteById(
            @PathVariable String id,
            @Valid @RequestBody UpdateSiteRequestDto dto,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.updateSiteById(id, dto, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @DeleteMapping("/{id}")
    public SiteResponseDto deleteSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.deleteSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @PostMapping("/{id}/activate")
    public SiteResponseDto activateSiteById(
            @PathVariable String id,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.activateSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @GetMapping
    public SiteItemsCountsDto getSites(
            @RequestParam(required = false) SiteStatusRequested status,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) SiteSortRequested sort,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {

        return siteService.getSites(status, q, sort, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }
}

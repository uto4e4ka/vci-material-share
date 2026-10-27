package com.vci_material_share.vci_material_share.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
@RequestMapping("api/v1/site")
public class SiteController {
    private final SiteService siteService;

    @PostMapping
    public SiteResponseDto createSite(@Valid @RequestBody SiteRequestDto dto, @AuthenticationPrincipal Jwt jwt) {
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        return siteService.createSite(dto, keycloakId);
    }

    @GetMapping
    public SiteResponseDto getSiteById(@RequestParam String id, @AuthenticationPrincipal Jwt jwt) {
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        return siteService.getSiteById(id, keycloakId);
    }

    @PutMapping
    public SiteResponseDto updateSiteById(@RequestParam String id, @RequestBody UpdateSiteRequestDto dto, @AuthenticationPrincipal Jwt jwt){
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        return siteService.updateSiteById(id, dto, keycloakId);
    }

    @DeleteMapping
    public void deleteSiteById(@RequestParam String id, @AuthenticationPrincipal Jwt jwt){
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        siteService.deleteSiteById(id, keycloakId);
    }
}

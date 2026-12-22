package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.OrganisationDto.*;
import com.vci_material_share.vci_material_share.service.OrganisationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/organisations")
@Tag(name = "Организации")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
public class OrganisationController {
    private final OrganisationService service;

    @GetMapping("/my")
    @Operation(summary = "Мои организации")
    public Organisations my(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "50") int limit) {
        return service.my(jwt, limit);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Создать организацию")
    public Card create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Create body) {
        return service.create(jwt, body);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Организация и её участники")
    public Card get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.get(jwt, id);
    }

    @PostMapping("/{id}/members")
    @Operation(summary = "Добавить участника по email")
    public Card add(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody AddMember body) {
        return service.add(jwt, id, body.email());
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Удалить участника или выйти из организации")
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @PathVariable UUID userId) {
        service.remove(jwt, id, userId);
    }

    @PostMapping("/{id}/transfer-creator")
    @Operation(summary = "Передать права создателя участнику")
    public Card transfer(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, @Valid @RequestBody Transfer body) {
        return service.transfer(jwt, id, body.newCreatorUserId());
    }
}

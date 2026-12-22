package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.PurchaseDto.*;
import com.vci_material_share.vci_material_share.service.PurchaseService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/purchases")
@Tag(name = "Закупки")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
public class PurchaseController {
    private final PurchaseService service;

    @GetMapping
    @Operation(summary = "Закупки активного владельца")
    public List<Purchase> list(@AuthenticationPrincipal Jwt jwt,
                               @RequestHeader(value = "X-Organization-Id", required = false) String org,
                               @RequestParam(defaultValue = "all") String status) {
        return service.list(jwt, org, status);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Закупка и связанные сделки")
    public Card get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                    @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.get(jwt, org, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Опубликовать закупку и подобрать предложения")
    public Created create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Create body,
                          @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.create(jwt, org, body);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Отменить закупку и непринятые предложения")
    public Purchase cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                           @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.cancel(jwt, org, id);
    }
}

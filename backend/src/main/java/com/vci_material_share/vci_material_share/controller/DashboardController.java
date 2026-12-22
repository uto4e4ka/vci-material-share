package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.DashboardDto.*;
import com.vci_material_share.vci_material_share.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/dashboard")
@Tag(name = "Главная")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
public class DashboardController {
    private final DashboardService service;

    @GetMapping("/summary")
    @Operation(summary = "Счётчики активного контекста")
    public Summary summary(@AuthenticationPrincipal Jwt jwt,
                           @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.summary(jwt, org);
    }

    @GetMapping("/tasks")
    @Operation(summary = "Сделки, требующие действий, и ближайшие сроки вывоза")
    public Tasks tasks(@AuthenticationPrincipal Jwt jwt,
                       @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.tasks(jwt, org);
    }
}

package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.OfferDto.*;
import com.vci_material_share.vci_material_share.service.OfferService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/offers")
@Tag(name = "Карта")
@io.swagger.v3.oas.annotations.security.SecurityRequirements
public class OfferController {
    private final OfferService service;

    @GetMapping
    @Operation(summary = "Поиск доступных предложений", description = "Координаты необязательны, радиус 1–100 км.")
    public Results find(@AuthenticationPrincipal Jwt jwt,
                        @RequestHeader(value = "X-Organization-Id", required = false) String org,
                        @RequestParam(required = false) Double lat,
                        @RequestParam(required = false) Double lon,
                        @RequestParam(name = "radius_km", defaultValue = "20") int radius,
                        @RequestParam(name = "category_id", required = false) Integer category,
                        @RequestParam(name = "sale_type", defaultValue = "all") String type,
                        @RequestParam(defaultValue = "distance") String sort,
                        @RequestParam(defaultValue = "") String q,
                        @RequestParam(defaultValue = "50") int limit) {
        return service.find(jwt, org, new Filter(lat, lon, radius, category, type, sort, q.strip(), limit));
    }
}

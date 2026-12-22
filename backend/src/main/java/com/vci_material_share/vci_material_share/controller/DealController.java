package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.DealDto.*;
import com.vci_material_share.vci_material_share.service.DealService;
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
@RequestMapping("/api/v1")
@Tag(name = "Заказы и сделки")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
public class DealController {
    private final DealService service;

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Оформить заказ с карты")
    public Card order(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody OrderInput input,
                      @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.order(jwt, org, input);
    }

    @GetMapping("/deals")
    @Operation(summary = "Сделки активного владельца")
    public List<Details> list(@AuthenticationPrincipal Jwt jwt,
                              @RequestHeader(value = "X-Organization-Id", required = false) String org,
                              @RequestParam(defaultValue = "all") String role,
                              @RequestParam(defaultValue = "all") String status) {
        return service.list(jwt, org, role, status);
    }

    @GetMapping("/deals/{id}")
    @Operation(summary = "Карточка сделки с отзывами")
    public Card get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                    @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.get(jwt, org, id);
    }

    @PostMapping("/deals/{id}/accept")
    @Operation(summary = "Принять предложение")
    public Card accept(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                       @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.change(jwt, org, id, DealService.Action.ACCEPT);
    }

    @PostMapping("/deals/{id}/confirm")
    @Operation(summary = "Подтвердить сделку и зарезервировать товар")
    public Card confirm(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                        @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.change(jwt, org, id, DealService.Action.CONFIRM);
    }

    @PostMapping("/deals/{id}/reject")
    @Operation(summary = "Отклонить заказ")
    public Card reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                       @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.change(jwt, org, id, DealService.Action.REJECT);
    }

    @PostMapping("/deals/{id}/complete")
    @Operation(summary = "Подтвердить получение и списать товар")
    public Card complete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                         @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.change(jwt, org, id, DealService.Action.COMPLETE);
    }

    @PostMapping("/deals/{id}/cancel")
    @Operation(summary = "Отменить сделку")
    public Card cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                       @RequestHeader(value = "X-Organization-Id", required = false) String org) {
        return service.change(jwt, org, id, DealService.Action.CANCEL);
    }

    @PostMapping("/deals/{id}/reviews")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Оставить отзыв о контрагенте")
    public Review review(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                         @RequestHeader(value = "X-Organization-Id", required = false) String org,
                         @Valid @RequestBody ReviewInput input) {
        return service.review(jwt, org, id, input);
    }
}

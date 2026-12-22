package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.AdminDto.*;
import com.vci_material_share.vci_material_share.service.AdminService;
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
@RequestMapping("/api/v1/admin")
@Tag(name = "Администрирование")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
public class AdminController {
    private final AdminService service;

    @GetMapping("/overview")
    @Operation(summary = "Сводка по платформе")
    public Overview overview(@AuthenticationPrincipal Jwt jwt) {
        return service.overview(jwt);
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Добавить категорию")
    public Category create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateCategory body) {
        return service.create(jwt, body);
    }

    @PatchMapping("/categories/{id}")
    @Operation(summary = "Изменить категорию")
    public Category patch(@AuthenticationPrincipal Jwt jwt, @PathVariable int id, @Valid @RequestBody PatchCategory body) {
        return service.patch(jwt, id, body);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Удалить неиспользуемую конечную категорию")
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable int id) {
        service.delete(jwt, id);
    }

    @GetMapping("/requests")
    @Operation(summary = "Заявки на модерацию")
    public List<RequestInfo> requests(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "all") String status) {
        return service.requests(jwt, status);
    }

    @GetMapping("/users")
    @Operation(summary = "Пользователи платформы")
    public List<UserInfo> users(@AuthenticationPrincipal Jwt jwt) {
        return service.users(jwt);
    }

    @PostMapping("/users/{id}/block")
    @Operation(summary = "Заблокировать пользователя")
    public UserInfo blockUser(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                    @RequestBody(required = false) Block body) {
        return service.moderateUser(jwt, id, true, body == null ? null : body.reason());
    }

    @PostMapping("/users/{id}/unblock")
    @Operation(summary = "Разблокировать пользователя")
    public UserInfo unblockUser(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.moderateUser(jwt, id, false, null);
    }

    @PostMapping("/requests/{id}/block")
    @Operation(summary = "Заблокировать заявку")
    public RequestInfo blockRequest(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                                    @RequestBody(required = false) Block body) {
        return service.moderateRequest(jwt, id, true, body == null ? null : body.reason());
    }

    @PostMapping("/requests/{id}/unblock")
    @Operation(summary = "Разблокировать заявку")
    public RequestInfo unblockRequest(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        return service.moderateRequest(jwt, id, false, null);
    }

    @GetMapping("/complaints")
    @Operation(summary = "Жалобы на платформе")
    public List<Complaint> complaints(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "all") String status) {
        return service.complaints(jwt, status);
    }

    @PostMapping("/complaints/{id}/resolve")
    @Operation(summary = "Удовлетворить жалобу")
    public Complaint resolve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                             @RequestBody(required = false) Decision body) {
        return service.decide(jwt, id, true, body == null ? null : body.resolution());
    }

    @PostMapping("/complaints/{id}/reject")
    @Operation(summary = "Отклонить жалобу")
    public Complaint reject(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
                            @RequestBody(required = false) Decision body) {
        return service.decide(jwt, id, false, body == null ? null : body.resolution());
    }
}

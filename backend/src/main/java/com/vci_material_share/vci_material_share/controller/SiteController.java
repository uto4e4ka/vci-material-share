package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteSortRequested;
import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteStatusRequested;
import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.site.*;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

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
@Tag(name = "Площадки", description = "Создание, чтение, изменение, деактивация и активация площадок")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
@ApiResponses({
        @ApiResponse(responseCode = "400", description = "Некорректный запрос: ошибка валидации полей/параметров, "
                + "неверный UUID или значение enum, либо нарушение бизнес-правила.", content = @Content(
                        mediaType = "application/json",
                        schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
        @ApiResponse(responseCode = "401", description = "Нет входа: отсутствует или невалиден JWT "
                + "(cookie ACCESS_TOKEN), либо его не удалось обновить по REFRESH_TOKEN. Операция не выполняется.", content = @Content),
        @ApiResponse(responseCode = "403", description = "Доступ запрещён: пользователь или организация "
                + "заблокированы, нет членства в организации из X-Organization-Id, либо операция недоступна роли "
                + "(администратор не может создавать, изменять, деактивировать, активировать площадки и запрашивать "
                + "их список; чтение одной площадки администратору доступно).",
                content = @Content(mediaType = "application/json",
                        schema = @Schema(implementation = ErrorResponse.class)))
})
public class SiteController {
    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final SiteService siteService;
    private final UserAccessValidator userAccessValidator;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Создать площадку", description = "Создаёт площадку в активном контексте. Владелец "
            + "определяется контекстом (owner_user_id или owner_org_id), is_active = true. Администратор "
            + "и заблокированный пользователь получают 403. Название и адрес обязательны, координаты "
            + "lat ∈ [-90; 90], lon ∈ [-180; 180].")
    @ApiResponse(responseCode = "201", description = "Площадка создана", content = @Content(
            mediaType = "application/json", schema = @Schema(implementation = SiteResponseDto.class)))
    public SiteResponseDto createSite(
            @Valid @RequestBody SiteRequestDto dto,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.createSite(dto, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Получить площадку", description = "Возвращает площадку по id из активного контекста. "
            + "Администратор может читать площадку любого владельца. Несуществующая или чужая площадка "
            + "возвращает 404 (существование чужого объекта не раскрывается).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Площадка найдена", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = SiteResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Площадка не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public SiteResponseDto getSiteById(
            @Parameter(description = "ID площадки", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
            @PathVariable String id,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.getSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Изменить площадку", description = "Частично обновляет name, address_text и location; "
            + "непереданные поля не меняются. is_active, owner_user_id и owner_org_id в теле запрещены (400). "
            + "Точку нельзя менять при активных сделках по позициям площадки (409).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Площадка обновлена", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = SiteResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Площадка не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409", description = "Точка не изменена: по позициям площадки есть активные сделки",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public SiteResponseDto updateSiteById(
            @Parameter(description = "ID площадки", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
            @PathVariable String id,
            @Valid @RequestBody UpdateSiteRequestDto dto,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.updateSiteById(id, dto, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Деактивировать площадку", description = "Мягкая деактивация: is_active = false. "
            + "Позиции склада не удаляются. При активных сделках по позициям площадки возвращает 409.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Площадка деактивирована", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = SiteResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Площадка не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409",
                    description = "Нельзя деактивировать: по позициям площадки есть активные сделки",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public SiteResponseDto deleteSiteById(
            @Parameter(description = "ID площадки", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
            @PathVariable String id,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.deleteSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @PostMapping("/{id}/activate")
    @Operation(summary = "Активировать площадку", description = "Включает площадку: is_active = true. "
            + "Ограничений по активным сделкам нет.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Площадка активирована", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = SiteResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Площадка не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public SiteResponseDto activateSiteById(
            @Parameter(description = "ID площадки", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
            @PathVariable String id,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return siteService.activateSiteById(id, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }

    @GetMapping
    @Operation(summary = "Список площадок", description = "Список площадок активного контекста с количеством "
            + "позиций и признаком активных сделок, плюс счётчики all/active/inactive. По умолчанию сортировка "
            + "ACTIVE_FIRST; администратор операцию не выполняет (403).")
    @ApiResponse(responseCode = "200", description = "Список площадок и счётчики", content = @Content(
            mediaType = "application/json", schema = @Schema(implementation = SiteItemsCountsDto.class)))
    public SiteItemsCountsDto getSites(
            @Parameter(description = "Фильтр по статусу: ALL, ACTIVE, INACTIVE (регистр не важен)",
                    schema = @Schema(allowableValues = { "ALL", "ACTIVE", "INACTIVE" }))
            @RequestParam(required = false) SiteStatusRequested status,
            @Parameter(description = "Поиск по названию и адресу площадки")
            @RequestParam(required = false) String q,
            @Parameter(description = "Сортировка: ACTIVE_FIRST (по умолчанию), NAME_ASC, CREATED_DESC",
                    schema = @Schema(allowableValues = { "ACTIVE_FIRST", "NAME_ASC", "CREATED_DESC" }))
            @RequestParam(required = false) SiteSortRequested sort,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {

        return siteService.getSites(status, q, sort, organizationId, userAccessValidator.requireKeycloakId(jwt));
    }
}

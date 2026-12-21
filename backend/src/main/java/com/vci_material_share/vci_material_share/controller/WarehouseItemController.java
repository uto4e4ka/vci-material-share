package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehouseItemService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/warehouse/items")
@Tag(name = "Склад", description = "Позиции склада: чтение, создание, частичное изменение и мягкое удаление")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
@ApiResponses({
        @ApiResponse(responseCode = "400", description = "Некорректный запрос: ошибка валидации полей/параметров, "
                + "неверный UUID/enum или нарушение бизнес-правила склада.", content = @Content(
                        mediaType = "application/json",
                        schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
        @ApiResponse(responseCode = "401", description = "Нет входа: отсутствует или невалиден JWT "
                + "(cookie ACCESS_TOKEN), либо его не удалось обновить по REFRESH_TOKEN. Операция не выполняется.", content = @Content),
        @ApiResponse(responseCode = "403", description = "Доступ запрещён: администратор на продуктовой операции, "
                + "пользователь или организация заблокированы, либо нет членства в организации из X-Organization-Id.",
                content = @Content(mediaType = "application/json",
                        schema = @Schema(implementation = ErrorResponse.class)))
})
public class WarehouseItemController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final WarehouseItemService warehouseItemService;
    private final UserAccessValidator userAccessValidator;

    @GetMapping("/{id}")
    @Operation(summary = "Получить позицию склада", description = "Возвращает позицию по id из активного контекста "
            + "с фотографиями, UI-статусом и признаками активной продажи/сделок. Удалённая позиция или позиция "
            + "чужого владельца возвращает 404. Администратор получает 403.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Позиция найдена", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = WarehouseItemResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Позиция не найдена, удалена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    private WarehouseItemResponseDto GetSingleWarehouseItem(
            @Parameter(description = "ID позиции склада", example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
            @PathVariable String id,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt)
     {
        return warehouseItemService.getSingleWarehouseItem(
                id,
                organizationId,
                userAccessValidator.requireKeycloakId(jwt));
     }

    @GetMapping
    @Operation(summary = "Список позиций склада", description = "Неудалённые позиции активного контекста: "
            + "личные (без заголовка) или принадлежащие организации из X-Organization-Id. Администратор "
            + "получает 403.")
    @ApiResponse(responseCode = "200", description = "Список позиций", content = @Content(
            mediaType = "application/json",
            array = @ArraySchema(schema = @Schema(implementation = WarehouseItemResponseDto.class))))
     private List<WarehouseItemResponseDto> GetWarehouseItems(
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String
            organizationId,
            @AuthenticationPrincipal Jwt jwt)
     {
         return warehouseItemService.getWarehouseItems(
                 organizationId,
                 userAccessValidator.requireKeycloakId(jwt));
     }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Создать позицию склада", description = "Создаёт позицию в активном контексте. "
            + "Нужна активная площадка того же владельца, категория без потомков и хотя бы одна фотография "
            + "(уникальные URL, sort_order 0..4, обязательно значение 0). Фотографии должны существовать "
            + "в MinIO (иначе 404). Условие condition: NEW/USED/REMAINS; unit: KG/T/M2/M3/PCS/BAG/PALLET/L. "
            + "Администратор получает 403.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Позиция создана", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = WarehouseItemResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Не найдены площадка, категория или фотография по URL",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public WarehouseItemResponseDto createWarehouseItem(
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WarehouseItemRequestDto warehouseItemRequestDto) {
        return warehouseItemService.createNewWarehouseItem(warehouseItemRequestDto,
                userAccessValidator.requireKeycloakId(jwt), orgId);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Изменить позицию склада", description = "Частичное обновление: непереданные поля "
            + "не меняются, явный null очищает description и storage_conditions. category_id и site_id "
            + "проверяются по контексту; новый site_id должен быть активной площадкой владельца. photos — "
            + "полная замена набора фотографий. При активных сделках по позиции возвращает 409.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Позиция обновлена", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = WarehouseItemResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Не найдены позиция, площадка, категория или фотография",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409",
                    description = "Нельзя изменить: по позиции есть активные сделки",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public WarehouseItemResponseDto updateWarehouseItem(
            @Parameter(description = "ID позиции склада", example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
            @PathVariable String id,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody WarehouseItemUpdateRequestDto warehouseItemUpdateRequestDto) {
        return warehouseItemService.updateWarehouseItem(warehouseItemUpdateRequestDto,
                userAccessValidator.requireKeycloakId(jwt), orgId, id);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Удалить позицию склада", description = "Мягкое удаление: проставляет deleted_at. "
            + "Удалённая позиция становится 404 при последующих чтениях. При активных сделках по позиции "
            + "или при активном лоте/заявке на вывоз с этой позицией возвращает 409.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Позиция помечена удалённой", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = WarehouseItemResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Позиция не найдена, удалена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409",
                    description = "Нельзя удалить: есть активные сделки или активный лот/заявка на вывоз",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public WarehouseItemResponseDto softDelete(
        @Parameter(description = "ID позиции склада", example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
        @PathVariable String id,
        @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
        @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String orgId,
        @AuthenticationPrincipal Jwt jwt
    ){
        return warehouseItemService.softDelete(id, userAccessValidator.requireKeycloakId(jwt), orgId);
    }
}

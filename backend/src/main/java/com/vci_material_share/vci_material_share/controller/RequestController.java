package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.request.RequestItemPatchDto;
import com.vci_material_share.vci_material_share.dto.request.RequestRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.RequestService;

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

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/requests")
@Tag(name = "Лоты и заявки на вывоз", description = "Публикация продаж (лот/заявка на вывоз), список, карточка, "
        + "изменение цены/минимальной партии и снятие")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
@ApiResponses({
        @ApiResponse(responseCode = "400", description = "Некорректный запрос: ошибка валидации, неверный UUID/enum, "
                + "недопустимый вид или нарушение правил публикации/изменения.", content = @Content(
                        mediaType = "application/json",
                        schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
        @ApiResponse(responseCode = "401", description = "Нет входа: отсутствует или невалиден JWT "
                + "(cookie ACCESS_TOKEN), либо его не удалось обновить по REFRESH_TOKEN. Операция не выполняется.", content = @Content),
        @ApiResponse(responseCode = "403", description = "Доступ запрещён: администратор на продуктовой операции, "
                + "пользователь или организация заблокированы, либо нет членства в организации из X-Organization-Id.",
                content = @Content(mediaType = "application/json",
                        schema = @Schema(implementation = ErrorResponse.class)))
})
public class RequestController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final UserAccessValidator userAccessValidator;
    private final RequestService requestService;

    @GetMapping
    @Operation(summary = "Список лотов и заявок на вывоз", description = "Список продаж активного контекста. "
            + "kind обязателен и может быть только sell (buy отклоняется с 400). sale_type фильтрует: all, lot "
            + "(без срока), removal (со сроком). status: all (по умолчанию) или ACTIVE, FULFILLED, EXPIRED, "
            + "CANCELLED, BLOCKED. Активные продажи идут первыми, затем по убыванию создания. Администратор "
            + "получает 403.")
    @ApiResponse(responseCode = "200", description = "Список продаж", content = @Content(
            mediaType = "application/json",
            array = @ArraySchema(schema = @Schema(implementation = RequestResponseDto.class))))
    private List<RequestResponseDto> getSales(
            @Parameter(description = "Вид заявки. Принимается только sell (регистр не важен)", required = true,
                    example = "sell")
            @RequestParam String kind,
            @Parameter(description = "Тип продажи: all (по умолчанию), lot, removal (регистр не важен)",
                    example = "all")
            @RequestParam(required = false, defaultValue = "all") String sale_type,
            @Parameter(description = "Статус: all (по умолчанию), active, fulfilled, expired, cancelled, blocked "
                    + "(регистр не важен)", example = "all")
            @RequestParam(required = false, defaultValue = "all") String status,
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.getRequests(kind, sale_type, status, userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Получить лот или заявку на вывоз", description = "Возвращает продажу по id из активного "
            + "контекста. Найденная, но чужая продажа или продажа не вида SELL возвращает 404 (404 также для "
            + "несуществующей). Администратор получает 403.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Продажа найдена", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = RequestResponseDto.class))),
            @ApiResponse(responseCode = "404",
                    description = "Лот/заявка не найден, не вид SELL или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    private RequestResponseDto getSingleSale(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @Parameter(description = "ID лота/заявки", example = "4a7bd8c1-3b2e-4f5a-8c9d-0123456789ab")
            @PathVariable("id") String id) {
        return requestService.getSingleRequest(userAccessValidator.requireKeycloakId(jwt), organizationId, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Опубликовать лот или заявку на вывоз", description = "Публикует продажу позиций склада "
            + "активного контекста. Без deadline_at создаётся лот (sale_type=LOT), с deadline_at — заявка на "
            + "вывоз (REMOVAL; desired_date обязательна, срок в будущем, дата не раньше сегодняшней и не позже "
            + "срока). kind только sell; нужен хотя бы один способ получения; items не пуст и "
            + "без дублей; каждая позиция принадлежит контексту, не удалена, имеет цену > 0 и min_quantity > 0 "
            + "и ≤ остатка. Позиция, уже выставленная в активной продаже, даёт 409. Администратор получает 403.")
    @ApiResponse(responseCode = "201", description = "Продажа создана", content = @Content(
            mediaType = "application/json",
            schema = @Schema(implementation = RequestResponseDto.class)))
    @ApiResponse(responseCode = "409",
            description = "Позиция уже выставлена в другой активной продаже",
            content = @Content(mediaType = "application/json",
                    schema = @Schema(implementation = ErrorResponse.class)))
    public RequestResponseDto publicRequest(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody RequestRequestDto dto,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.publicRequest(dto, userAccessValidator.requireKeycloakId(jwt), organizationId);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Изменить цену и минимальную партию строк", description = "Принимает список строк лота: "
            + "id строки (RequestItemDto.id), price_per_unit и/или min_quantity. Менять можно только эти поля: "
            + "даты (deadline_at/desired_date/desired_time), любые другие поля, а также отсутствующий или чужой "
            + "id отклоняются с 400. Неактивная продажа или продажа со сделками возвращает 409.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Продажа обновлена", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = RequestResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Продажа не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409", description = "Лот недоступен или по лоту есть сделки",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public RequestResponseDto patchRequest(
            @Parameter(description = "ID лота/заявки", example = "4a7bd8c1-3b2e-4f5a-8c9d-0123456789ab")
            @PathVariable String id,
            @RequestBody @Valid List<RequestItemPatchDto> patch,
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.patchRequest(
                id, patch,
                userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Снять лот или заявку на вывоз", description = "Переводит активную продажу и её строки "
            + "в статус CANCELLED. Неактивная продажа или продажа с активными сделками возвращает 409. "
            + "Чужая или несуществующая продажа — 404. Администратор получает 403.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Продажа снята", content = @Content(
                    mediaType = "application/json",
                    schema = @Schema(implementation = RequestResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Продажа не найдена или не принадлежит контексту",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class))),
            @ApiResponse(responseCode = "409",
                    description = "Продажа недоступна или по ней есть активные сделки",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public RequestResponseDto cancelRequest(
            @Parameter(description = "ID лота/заявки", example = "4a7bd8c1-3b2e-4f5a-8c9d-0123456789ab")
            @PathVariable String id,
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.cancelRequest(
                id,
                userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }


}

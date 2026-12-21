package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehousePhotoResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehousePhotoService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/warehouse/photos")
@RequiredArgsConstructor
@Tag(name = "Склад: фотографии", description = "Загрузка фотографий позиций склада в MinIO")
@SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
@ApiResponses({
        @ApiResponse(responseCode = "400", description = "Некорректный запрос: не multipart/form-data или нет поля "
                + "file, файл больше 10 МБ, неподдерживаемый тип файла (разрешены JPEG, PNG, WEBP) либо ошибка "
                + "валидации.", content = @Content(mediaType = "application/json",
                        schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
        @ApiResponse(responseCode = "401", description = "Нет входа: отсутствует или невалиден JWT "
                + "(cookie ACCESS_TOKEN), либо его не удалось обновить по REFRESH_TOKEN. Операция не выполняется.", content = @Content),
        @ApiResponse(responseCode = "403", description = "Доступ запрещён: администратор, пользователь или "
                + "организация заблокированы, либо нет членства в организации из X-Organization-Id.",
                content = @Content(mediaType = "application/json",
                        schema = @Schema(implementation = ErrorResponse.class)))
})
public class WarehousePhotoController {

    private final WarehousePhotoService warehousePhotoService;
    private final UserAccessValidator userAccessValidator;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Загрузить фотографию", description = "Принимает один файл JPEG/PNG/WEBP до 10 МБ "
            + "в поле multipart-формы `file` и сохраняет его в MinIO в каталог пользователя или организации "
            + "активного контекста. Возвращает публичный URL для использования в photos позиции склада. "
            + "Тип проверяется по расширению и реальному MIME. Администратор получает 403.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Файл сохранён, возвращён публичный URL",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = WarehousePhotoResponseDto.class))),
            @ApiResponse(responseCode = "404", description = "Локальный пользователь из JWT не найден",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    public WarehousePhotoResponseDto savePhoto(
            @Parameter(description = "Файл изображения (jpeg, png, webp), не больше 10 МБ")
            @RequestParam("file") MultipartFile file,
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = OpenApiConfig.ORGANIZATION_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt) {
        return warehousePhotoService.createPhoto(file, userAccessValidator.requireKeycloakId(jwt), organizationId);
    }
}

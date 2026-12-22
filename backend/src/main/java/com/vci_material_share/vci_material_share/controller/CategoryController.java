package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.categories.CategoryDto;
import com.vci_material_share.vci_material_share.dto.categories.CategoryLeavesDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.CategoryService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/categories")
@Tag(name = "Категории", description = "Справочник листовых категорий материалов")
public class CategoryController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";
    private final CategoryService categoryService;
    private final UserAccessValidator userAccessValidator;

    @GetMapping
    public List<CategoryDto> getCategories() {
        return categoryService.getCategories();
    }

    @GetMapping("/leaves")
    @SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
    @ApiResponses({
            @ApiResponse(responseCode = "400", description = "Неверный UUID организации в X-Organization-Id",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
            @ApiResponse(responseCode = "401", description = "Нет входа: отсутствует или невалиден JWT "
                    + "(cookie ACCESS_TOKEN), либо его не удалось обновить по REFRESH_TOKEN. Операция не выполняется.", content = @Content),
            @ApiResponse(responseCode = "403", description = "Доступ запрещён: администратор, пользователь или "
                    + "организация заблокированы, либо нет членства в организации из X-Organization-Id.",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
    @Operation(summary = "Листовые категории", description = "Возвращает категории без потомков, отсортированные "
            + "по названию. Используются для выбора категории позиции склада. Администратор получает 403.")
    @ApiResponse(responseCode = "200", description = "Список листовых категорий", content = @Content(
            mediaType = "application/json",
            array = @ArraySchema(schema = @Schema(implementation = CategoryLeavesDto.class))))
    public List<CategoryLeavesDto> getLeavesCategories(
            @Parameter(description = OpenApiConfig.ORGANIZATION_HEADER_DESCRIPTION,
                    example = OpenApiConfig.ORGANIZATION_HEADER_EXAMPLE)
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @AuthenticationPrincipal Jwt jwt)
    {
        return categoryService.getCategoryLeaves(organizationId, userAccessValidator.requireKeycloakId(jwt));
    }
}

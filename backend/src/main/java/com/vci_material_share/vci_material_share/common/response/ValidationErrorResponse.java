package com.vci_material_share.vci_material_share.common.response;

import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Тело ответа 400 при ошибках Bean Validation: {@code {"error":"VALIDATION_ERROR","fields":{...}}}.
 * Используется в OpenAPI-схемах; формируется в {@code GlobalExceptionHandler}.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Ошибки валидации входных полей")
public class ValidationErrorResponse {

    @Schema(description = "Код ошибки", example = "VALIDATION_ERROR")
    private String error;

    @Schema(description = "Ошибки по полям: имя поля -> сообщение", example = "{\"name\":\"Введите название\"}")
    private Map<String, String> fields;
}

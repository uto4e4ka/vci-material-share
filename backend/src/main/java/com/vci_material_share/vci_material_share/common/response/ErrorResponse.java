package com.vci_material_share.vci_material_share.common.response;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data 
@AllArgsConstructor 
@NoArgsConstructor 
@Schema(description = "Прикладная ошибка API")
public class ErrorResponse {
    @Schema(description = "Код ошибки", example = "BUSINESS_ERROR")
    private String error;
    @Schema(description = "Человекочитаемое описание ошибки", example = "Позиция недоступна для публикации")
    private String message;
}

package com.vci_material_share.vci_material_share.dto.site;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Счётчики площадок")
public class CountsDto {
    @Schema(description = "Всего площадок", example = "5")
    private Integer all;
    @Schema(description = "Активных площадок", example = "3")
    private Integer active;
    @Schema(description = "Неактивных площадок", example = "2")
    private Integer inactive;
}

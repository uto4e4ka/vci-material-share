package com.vci_material_share.vci_material_share.dto.categories;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Листовая категория материала")
public class CategoryLeavesDto {
    @Schema(description = "ID категории", example = "12")
    private String id;

    @Schema(description = "Название категории", example = "Цемент")
    private String name;

    @JsonProperty("parent_id")
    @Schema(description = "ID родительской категории", example = "3", nullable = true)
    private String parentId;

    @Schema(description = "Slug категории", example = "cement")
    private String slug;
}

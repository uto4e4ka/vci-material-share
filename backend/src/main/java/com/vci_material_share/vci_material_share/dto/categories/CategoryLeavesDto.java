package com.vci_material_share.vci_material_share.dto.categories;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class CategoryLeavesDto {
    private String id;
    private String name;
    @JsonProperty("parent_id")
    private String parentId;
    private String slug;
}

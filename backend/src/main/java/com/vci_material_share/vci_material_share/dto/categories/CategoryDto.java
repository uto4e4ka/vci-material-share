package com.vci_material_share.vci_material_share.dto.categories;

import com.fasterxml.jackson.annotation.JsonProperty;

public record CategoryDto(
        Integer id,
        @JsonProperty("parent_id") Integer parentId,
        String name,
        String slug,
        @JsonProperty("is_leaf") boolean isLeaf) {
}

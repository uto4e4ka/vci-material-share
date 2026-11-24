package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.dto.categories.CategoryLeavesDto;

public class CategoryLeavesMapper {
    public static CategoryLeavesDto mapToDto(Category category) {
        return CategoryLeavesDto.builder()
                .id(category.getId().toString())
                .name(category.getName())
                .parentId(category.getParent().getId().toString())
                .slug(category.getSlug())
                .build();
    }
}

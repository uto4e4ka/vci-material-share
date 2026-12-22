package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.dto.categories.CategoryDto;
import com.vci_material_share.vci_material_share.repository.CategoryRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Sort;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class CategoryServiceTest {
    private final CategoryRepository repository = mock(CategoryRepository.class);
    private final UserAccessValidator accessValidator = mock(UserAccessValidator.class);
    private final CategoryService service = new CategoryService(accessValidator, repository);
    private final Sort byName = Sort.by(Sort.Order.asc("name"));

    @Test
    void returnsAllCategoriesInNameOrderWithLeafFlags() {
        var parent = Category.builder().id(1).name("Building materials").slug("materials").build();
        var child = Category.builder().id(2).parent(parent).name("Cement").slug("cement").build();
        var rootLeaf = Category.builder().id(3).name("Tools").slug("tools").build();
        when(repository.findAll(byName)).thenReturn(List.of(parent, child, rootLeaf));

        assertThat(service.getCategories()).containsExactly(
                new CategoryDto(1, null, "Building materials", "materials", false),
                new CategoryDto(2, 1, "Cement", "cement", true),
                new CategoryDto(3, null, "Tools", "tools", true));
        verifyNoInteractions(accessValidator);
    }

    @Test
    void returnsEmptyListWhenThereAreNoCategories() {
        when(repository.findAll(byName)).thenReturn(List.of());

        assertThat(service.getCategories()).isEmpty();
        verifyNoInteractions(accessValidator);
    }
}

package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.dto.categories.CategoryLeavesDto;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.mapper.CategoryLeavesMapper;
import com.vci_material_share.vci_material_share.repository.CategoryRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class CategoryService {

    private final UserAccessValidator userAccessValidator;
    private final CategoryRepository categoryRepository;

    public List<CategoryLeavesDto> getCategoryLeaves(String organizationId, String keycloakId)
    {
        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
        userAccessValidator.requireNotAdmin(context.getUser());

        List<Category> categories = categoryRepository.findByChildrenIsEmpty(Sort.by(Sort.Order.asc("name")));
        return categories.stream().map(CategoryLeavesMapper::mapToDto).toList();
    }
}

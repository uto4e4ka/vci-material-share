package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.categories.CategoryLeavesDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.CategoryService;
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
public class CategoryController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";
    private final CategoryService categoryService;
    private final UserAccessValidator userAccessValidator;

    @GetMapping("/leaves")
    public List<CategoryLeavesDto> getLeavesCategories(@RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
                                                       @AuthenticationPrincipal Jwt jwt)
    {
        return categoryService.getCategoryLeaves(organizationId, userAccessValidator.requireKeycloakId(jwt));
    }
}

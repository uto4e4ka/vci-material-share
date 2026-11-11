package com.vci_material_share.vci_material_share.dto.site;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.User;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class SiteContextDto {
    private Organization organization;
    private User user;
}

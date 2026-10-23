package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.dto.OrganizationDto;

public class OrganizationMapper {
    public static OrganizationDto mapToDto(Organization org) {
        return OrganizationDto.builder()
                .id(org.getId().toString())
                .name(org.getName())
                .inn(org.getInn())
                .address(org.getLegalAddress())
                .phone(org.getPhone())
                .createdAt(org.getCreatedAt().toString())
                .build();
    }
}

package com.vci_material_share.vci_material_share.mapper;

import java.util.UUID;

import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.enum_custom.UserRole;
import com.vci_material_share.vci_material_share.dto.RegisterRequest;

public class UserMapper {
    public static User mapToEntity(RegisterRequest request, String keycloakId){
        return User.builder()
            .keycloakId(UUID.fromString(keycloakId))
            .role(UserRole.fromString(request.getRole().toUpperCase()))
            .phone(request.getPhone())
            .email(request.getEmail())
            .fullName(request.getFullName())
            .companyName(request.getCompanyName())
            .build();
    }
}

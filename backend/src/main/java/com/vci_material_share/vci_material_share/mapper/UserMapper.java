package com.vci_material_share.vci_material_share.mapper;

import java.util.List;
import java.util.UUID;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;


public class UserMapper {
    public static User mapToEntity(RegisterRequest request, String keycloakId, String email) {
        return User.builder()
                .keycloakId(UUID.fromString(keycloakId))
                .phone(request.getPhone())
                .email(email)
                .fullName(request.getFullName())
                .build();
    }

    public static UserDto mapToDto(User user) {
        return mapToDto(user, List.of());
    }

    public static UserDto mapToDto(User user, List<Organization> orgs) {

        return UserDto.builder()
                .admin(user.isAdmin())
                .id(user.getId().toString())
                .keycloakId(user.getKeycloakId().toString())
                .phone(user.getPhone())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .organisations(orgs.stream().map(OrganizationMapper::mapToDto).toList())
                .createdAt(user.getCreatedAt().toString())
                .build();
    }
}

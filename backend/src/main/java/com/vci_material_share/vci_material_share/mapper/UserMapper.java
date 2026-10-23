package com.vci_material_share.vci_material_share.mapper;

import java.util.List;
import java.util.UUID;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.OrganizationMember;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import org.jboss.resteasy.annotations.Query;

public class UserMapper {
    public static User mapToEntity(RegisterRequest request, String keycloakId, String email) {
        return User.builder()
                .keycloakId(UUID.fromString(keycloakId))
                .phone(request.getPhone())
                .email(email)
                .fullName(request.getFullName())
                .build();
    }

    public static UserDto mapToDto(User user, List<Organization> orgs) {

        return UserDto.builder()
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

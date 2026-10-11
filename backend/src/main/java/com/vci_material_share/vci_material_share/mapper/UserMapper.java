package com.vci_material_share.vci_material_share.mapper;

import java.util.UUID;

import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.enum_custom.UserRole;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.KeycloakTokenResponse;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.dto.auth.RegisterResponse;

public class UserMapper {
    public static User mapToEntity(RegisterRequest request, String keycloakId) {
        return User.builder()
                .keycloakId(UUID.fromString(keycloakId))
                .role(UserRole.fromString(request.getRole() == null ? UserRole.BOTH.name() : request.getRole().toUpperCase()))
                .phone(request.getPhone())
                .email(request.getEmail())
                .fullName(request.getFullName())
                .companyName(request.getCompanyName())
                .build();
    }

    public static RegisterResponse mapToDto(User user, KeycloakTokenResponse tokens) {
        return RegisterResponse.builder()
                .accessToken(tokens.getAccessToken())
                .refreshToken(tokens.getRefreshToken())
                .user(UserDto.builder()
                        .id(user.getId().toString())
                        .keycloakId(user.getKeycloakId().toString())
                        .role(user.getRole().getDatabaseValue())
                        .phone(user.getPhone())
                        .email(user.getEmail())
                        .fullName(user.getFullName())
                        .companyName(user.getCompanyName())
                        .createdAt(user.getCreatedAt().toString())
                        .build())
                .build();
    }
}

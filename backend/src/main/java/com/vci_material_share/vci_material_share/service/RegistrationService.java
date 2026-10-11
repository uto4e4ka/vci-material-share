package com.vci_material_share.vci_material_share.service;

import org.keycloak.admin.client.Keycloak;
import org.keycloak.admin.client.resource.UsersResource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.common.exception.KeycloakError;
import com.vci_material_share.vci_material_share.common.exception.ValidationException;
import com.vci_material_share.vci_material_share.common.utils.CreateKeycloakUserUtil;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.auth.KeycloakTokenResponse;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.dto.auth.RegisterResponse;
import com.vci_material_share.vci_material_share.mapper.UserMapper;
import com.vci_material_share.vci_material_share.repository.UserRepository;

import jakarta.ws.rs.core.Response;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RegistrationService {
    private final Keycloak keycloak;
    private final UserRepository userRepository;
    private final KeycloakAuthService keycloakAuthService;
    @Value("${keycloak.realm}")
    private String realm;

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ValidationException("User with email: " + request.getEmail() + " already exists");
        }
        if (userRepository.existsByPhone(request.getPhone())) {
            throw new ValidationException("User with phone: " + request.getPhone() + " already exists");
        }
        if (request.getPassword().length() < 8 || request.getPassword().length() > 67) {
            throw new ValidationException("Password must be between 8 and 67 characters long");
        }

        UsersResource users = keycloak.realm(realm).users();
        var existingUsers = users.searchByEmail(
                request.getEmail(),
                true);

        String keycloakId;

        if (!existingUsers.isEmpty()) {
            keycloakId = existingUsers.get(0).getId();
        } else {
            UsersResource userResource = keycloak.realm(realm).users();
            Response response = userResource.create(CreateKeycloakUserUtil.createKcUser(request));

            if (response.getStatus() != 201) {
                throw new KeycloakError(response.readEntity(String.class));
            }

            String location = response.getHeaderString("Location");
            keycloakId = location.substring(location.lastIndexOf('/') + 1);
        }

        KeycloakTokenResponse tokens = keycloakAuthService.getTokens(request.getEmail(), request.getPassword());
        User user = userRepository.save(UserMapper.mapToEntity(request, keycloakId));
        return UserMapper.mapToDto(user, tokens);
    }
}

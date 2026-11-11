package com.vci_material_share.vci_material_share.service;

import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.common.exception.ValidationException;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.mapper.UserMapper;
import com.vci_material_share.vci_material_share.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import java.util.ArrayList;

@Service
@RequiredArgsConstructor
public class RegistrationService {
    private final UserRepository userRepository;
    @Value("${keycloak.realm}")
    private String realm;

    @Transactional
    public UserDto register(RegisterRequest request, String keyCloakId, String email) {
        if (userRepository.existsByKeycloakId(UUID.fromString(keyCloakId))) {
            throw new ValidationException("User already registered");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ValidationException("User with email: " + email + " already exists");
        }
        if (userRepository.existsByPhone(request.getPhone())) {
            throw new ValidationException("User with phone: " + request.getPhone() + " already exists");
        }
        User user = userRepository.saveAndFlush(UserMapper.mapToEntity(request, keyCloakId, email));

        return UserMapper.mapToDto(user, new ArrayList<>());
    }

    @Transactional(readOnly = true)
    public Optional<UserDto> findByKeycloakId(String keyCloakId) {
        
        return userRepository.findByKeycloakId(UUID.fromString(keyCloakId)).map(UserMapper::mapToDto);
    }
}

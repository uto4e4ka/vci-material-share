package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.mapper.UserMapper;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ProfileService {
    private final UserAccessValidator access;
    private final UserRepository users;

    @Transactional
    public UserDto update(Jwt jwt, RegisterRequest request) {
        var user = access.requireActiveUser(access.requireKeycloakId(jwt));
        String phone = request.getPhone().strip();
        if (phone.chars().filter(Character::isDigit).count() < 7) {
            throw new BusinessException("Некорректный формат телефона");
        }
        try {
            users.updateProfile(user.getId(), request.getFullName().strip(), phone);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("Телефон уже занят");
        }
        return UserMapper.mapToDto(users.findById(user.getId()).orElseThrow());
    }
}

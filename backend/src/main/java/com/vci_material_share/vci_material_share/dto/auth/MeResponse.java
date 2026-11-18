package com.vci_material_share.vci_material_share.dto.auth;

import com.vci_material_share.vci_material_share.dto.UserDto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Состояние текущего пользователя для фронтенда.
 * registered = false — пользователь вошёл через Keycloak, но ещё не заполнил профиль (POST /register).
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class MeResponse {
    private String email;
    private String name;
    private boolean registered;
    private UserDto user;
}

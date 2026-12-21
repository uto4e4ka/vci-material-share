package com.vci_material_share.vci_material_share.dto.auth;

import com.vci_material_share.vci_material_share.dto.UserDto;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Состояние текущего пользователя")
public class MeResponse {
    @Schema(description = "Email из JWT", example = "user@example.com", nullable = true)
    private String email;

    @Schema(description = "Имя из JWT", example = "Тестовый пользователь", nullable = true)
    private String name;

    @Schema(description = "Создан ли локальный профиль", example = "true")
    private boolean registered;

    @Schema(description = "Локальный профиль, если зарегистрирован", nullable = true)
    private UserDto user;
}

package com.vci_material_share.vci_material_share.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Регистрация локального профиля; email и Keycloak ID берутся из JWT")
public class RegisterRequest {
    @JsonProperty("full_name")
    @NotBlank(message = "Полное имя обязательно")
    @Schema(description = "Полное имя", example = "Тестовый пользователь")
    private String fullName;

    @Pattern(regexp = "^\\+?[0-9\\s\\-().]{7,20}$", message = "Некорректный формат телефона")
    @NotBlank(message = "Телефон обязателен")
    @Schema(description = "Телефон: цифры, пробелы, +, -, (, ), .; длина 7–20", example = "+7 000 000-00-00")
    private String phone;
}

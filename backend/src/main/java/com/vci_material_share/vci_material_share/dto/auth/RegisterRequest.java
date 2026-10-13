package com.vci_material_share.vci_material_share.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RegisterRequest {
    @NotBlank(message = "Email обязателен")
    @Email(message = "Некорректный формат email")
    private String email;
    @NotBlank(message = "Пароль обязателен")
    @Size(min = 8, max = 67, message = "Пароль должен содержать от 8 до 67 символов")
    private String password;
    @JsonProperty("full_name")
    @NotBlank(message = "Полное имя обязательно")
    private String fullName;
    @NotBlank(message = "Телефон обязателен")
    private String phone;
    @JsonProperty("company_name")
    private String companyName;
    private String role;
}

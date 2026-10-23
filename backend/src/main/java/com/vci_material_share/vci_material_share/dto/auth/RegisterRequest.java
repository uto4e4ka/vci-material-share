package com.vci_material_share.vci_material_share.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;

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
public class RegisterRequest {
    @JsonProperty("full_name")
    @NotBlank(message = "Полное имя обязательно")
    private String fullName;
    @Pattern(regexp = "^\\+?[0-9\\s\\-().]{7,20}$", message = "Некорректный формат телефона")
    @NotBlank(message = "Телефон обязателен")
    private String phone;
    //@JsonProperty("company_name")
    //private String companyName;
    //private String role;
}

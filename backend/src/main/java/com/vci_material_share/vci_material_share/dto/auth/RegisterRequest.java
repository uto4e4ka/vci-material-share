package com.vci_material_share.vci_material_share.dto.auth;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data 
@Builder 
@AllArgsConstructor 
@NoArgsConstructor 
public class RegisterRequest {
    private String email;
    private String password;
    @JsonProperty("full_name")
    private String fullName;
    private String phone;
    @JsonProperty("company_name")
    private String companyName;
    private String role;
}

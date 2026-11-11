package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data 
@Builder 
@AllArgsConstructor 
@NoArgsConstructor 
public class UserDto {
    private String id;
    @JsonProperty("is_admin")
    private boolean admin;
    @JsonProperty("keycloak_id")
    private String keycloakId;
    private String phone;
    private String email;
    @JsonProperty("full_name")
    private String fullName;
    @JsonProperty("company_name")
    private List<OrganizationDto> organisations;
    @JsonProperty("created_at")
    private String createdAt;
}

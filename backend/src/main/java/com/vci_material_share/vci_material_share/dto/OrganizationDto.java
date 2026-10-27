package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class OrganizationDto {
    private String id;
    private String name;
    private String inn;
    private String address;
    private String phone;
    @JsonProperty("created_at")
    private String createdAt;
}

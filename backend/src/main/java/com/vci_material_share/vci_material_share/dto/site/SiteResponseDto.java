package com.vci_material_share.vci_material_share.dto.site;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data 
@Builder 
@AllArgsConstructor 
@NoArgsConstructor 
public class SiteResponseDto {
    private String id;
    @JsonProperty("owner_user_id")
    private String ownerUserId;
    @JsonProperty("owner_org_id")
    private String ownerOrganizationId;
    private String name;
    @JsonProperty("address_text")
    private String addressText;
    private boolean isActive;
    @JsonProperty("created_at")
    private String createdAt;
}

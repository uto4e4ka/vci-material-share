package com.vci_material_share.vci_material_share.dto.site;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.common.validation.NotBlankIfPresent;

import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class UpdateSiteRequestDto {
    @NotBlankIfPresent(message = "Введите название")
    private String name;
    @JsonProperty("address_text")
    @NotBlankIfPresent(message = "Введите адрес")
    private String addressText;
    @Valid
    private Location location;

    // Поля ниже не изменяются этим запросом: они принимаются только для того,
    // чтобы вернуть документированную ошибку 400 вместо generic-ошибки Jackson.
    @JsonProperty("is_active")
    private Boolean isActive;
    @JsonProperty("owner_user_id")
    private String ownerUserId;
    @JsonProperty("owner_org_id")
    private String ownerOrganizationId;
}

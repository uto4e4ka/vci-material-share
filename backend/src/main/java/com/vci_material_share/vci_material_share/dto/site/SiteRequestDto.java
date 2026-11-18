package com.vci_material_share.vci_material_share.dto.site;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class SiteRequestDto {
    @NotBlank(message = "Введите название")
    private String name;
    @JsonProperty("address_text")
    @NotBlank(message = "Введите адрес")
    private String addressText;
    @Valid
    @NotNull(message = "Укажите точку на карте")
    private Location location;
}

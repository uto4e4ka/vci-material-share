package com.vci_material_share.vci_material_share.dto.site;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Создание площадки")
public class SiteRequestDto {
    @NotBlank(message = "Введите название")
    @Schema(description = "Название площадки", example = "Склад на Ленина")
    private String name;

    @JsonProperty("address_text")
    @NotBlank(message = "Введите адрес")
    @Schema(description = "Адрес площадки", example = "Москва, ул. Ленина, 1")
    private String addressText;

    @Valid
    @NotNull(message = "Укажите точку на карте")
    @Schema(description = "Координаты площадки")
    private Location location;
}

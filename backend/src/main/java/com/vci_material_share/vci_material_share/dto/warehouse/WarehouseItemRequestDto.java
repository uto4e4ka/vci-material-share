package com.vci_material_share.vci_material_share.dto.warehouse;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class WarehouseItemRequestDto {

    @NotNull(message = "category_id обязателен для заполнения")
    @JsonProperty("category_id")
    private Integer categoryId;

    @NotBlank(message = "title не может быть пустым")
    private String title;

    private String description;

    @NotBlank(message = "condition обязателен для заполнения")
    private String condition;

    @NotNull(message = "quantity обязателен для заполнения")
    private BigDecimal quantity;

    @NotBlank(message = "unit обязателен для заполнения")
    private String unit;

    @JsonProperty("length_cm")
    @NotNull(message = "length_cm обязателен для заполнения")
    @Positive(message = "length_cm должен быть больше 0")
    private Integer lengthCm;

    @JsonProperty("width_cm")
    @NotNull(message = "width_cm обязателен для заполнения")
    @Positive(message = "width_cm должен быть больше 0")
    private Integer widthCm;

    @JsonProperty("height_cm")
    @NotNull(message = "height_cm обязателен для заполнения")
    @Positive(message = "height_cm должен быть больше 0")
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    @NotNull(message = "weight_per_unit_kg обязателен для заполнения")
    @Positive(message = "weight_per_unit_kg должен быть больше 0")
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    @NotNull(message = "volume_per_unit_m3 обязателен для заполнения")
    @Positive(message = "volume_per_unit_m3 должен быть больше 0")
    private BigDecimal volumePerUnitM3;

    @NotBlank(message = "site_id обязателен для заполнения")
    @JsonProperty("site_id")
    private String siteId;

    @JsonProperty("storage_conditions")
    private String storageConditions;

    @Builder.Default
    @JsonProperty("loading_required")
    private Boolean loadingRequired = false;

    @Builder.Default
    @JsonProperty("unloading_required")
    private Boolean unloadingRequired = false;

    @Valid
    @NotNull(message = "photos обязателен для заполнения")
    private List<WarehouseItemPhotoRequestDto> photos;
}

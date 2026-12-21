package com.vci_material_share.vci_material_share.dto.warehouse;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Создание позиции склада")
public class WarehouseItemRequestDto {

    @NotNull(message = "category_id обязателен для заполнения")
    @JsonProperty("category_id")
    @Schema(description = "ID листовой категории", example = "12")
    private Integer categoryId;

    @NotBlank(message = "title не может быть пустым")
    @Schema(description = "Название позиции", example = "Цемент М500")
    private String title;

    @Schema(description = "Описание позиции", example = "Мешки по 50 кг", nullable = true)
    private String description;

    @NotBlank(message = "condition обязателен для заполнения")
    @Schema(description = "Состояние: NEW, USED, REMAINS (регистр не важен)", example = "NEW",
            allowableValues = { "NEW", "USED", "REMAINS" })
    private String condition;

    @NotNull(message = "quantity обязателен для заполнения")
    @Schema(description = "Количество в позиции", example = "10.0")
    private BigDecimal quantity;

    @NotBlank(message = "unit обязателен для заполнения")
    @Schema(description = "Единица измерения: KG, T, M2, M3, PCS, BAG, PALLET, L (регистр не важен)",
            example = "KG", allowableValues = { "KG", "T", "M2", "M3", "PCS", "BAG", "PALLET", "L" })
    private String unit;

    @JsonProperty("length_cm")
    @NotNull(message = "length_cm обязателен для заполнения")
    @Positive(message = "length_cm должен быть больше 0")
    @Schema(description = "Длина, см (> 0)", example = "40")
    private Integer lengthCm;

    @JsonProperty("width_cm")
    @NotNull(message = "width_cm обязателен для заполнения")
    @Positive(message = "width_cm должен быть больше 0")
    @Schema(description = "Ширина, см (> 0)", example = "30")
    private Integer widthCm;

    @JsonProperty("height_cm")
    @NotNull(message = "height_cm обязателен для заполнения")
    @Positive(message = "height_cm должен быть больше 0")
    @Schema(description = "Высота, см (> 0)", example = "15")
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    @NotNull(message = "weight_per_unit_kg обязателен для заполнения")
    @Positive(message = "weight_per_unit_kg должен быть больше 0")
    @Schema(description = "Вес единицы, кг (> 0)", example = "50.0")
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    @NotNull(message = "volume_per_unit_m3 обязателен для заполнения")
    @Positive(message = "volume_per_unit_m3 должен быть больше 0")
    @Schema(description = "Объём единицы, м³ (> 0)", example = "0.018")
    private BigDecimal volumePerUnitM3;

    @NotBlank(message = "site_id обязателен для заполнения")
    @JsonProperty("site_id")
    @Schema(description = "ID активной площадки того же владельца", format = "uuid",
            example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
    private String siteId;

    @JsonProperty("storage_conditions")
    @Schema(description = "Условия хранения", example = "Сухое помещение", nullable = true)
    private String storageConditions;

    @Builder.Default
    @JsonProperty("loading_required")
    @Schema(description = "Требуется погрузка (по умолчанию false)", example = "false")
    private Boolean loadingRequired = false;

    @Builder.Default
    @JsonProperty("unloading_required")
    @Schema(description = "Требуется разгрузка (по умолчанию false)", example = "false")
    private Boolean unloadingRequired = false;

    @Valid
    @NotNull(message = "photos обязателен для заполнения")
    @Schema(description = "Фотографии позиции: минимум одна, URL уникальны, sort_order 0..4, значение 0 обязательно")
    private List<WarehouseItemPhotoRequestDto> photos;
}

package com.vci_material_share.vci_material_share.dto.warehouse;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.Valid;

import jakarta.validation.constraints.Positive;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Тело PATCH-запроса позиции склада: {@code null} = «поле не передано, не менять».
 *
 * <p>В классе намеренно нет {@code @Builder}/{@code @AllArgsConstructor}:
 * Jackson 3 выбирает такой конструктор как property-based creator и тогда
 * требует передавать служебные presence-флаги. Остаётся один публичный
 * no-arg конструктор, и Jackson идёт через сеттеры.
 */
@Data
@NoArgsConstructor
public class WarehouseItemUpdateRequestDto {

    @JsonProperty("category_id")
    private Integer categoryId;

    private String title;

    private String description;

    /**
     * Признак того, что {@code description} пришёл в запросе (в том числе как
     * явный {@code null}). Позволяет отличить «не передано» от «очистить».
     * В JSON не участвует и выставляется только сеттером {@link #setDescription(String)}.
     */
    @JsonIgnore
    private boolean descriptionPresent;

    private String condition;

    private BigDecimal quantity;

    private String unit;

    @JsonProperty("length_cm")
    @Positive(message = "length_cm должен быть больше 0")
    private Integer lengthCm;

    @JsonProperty("width_cm")
    @Positive(message = "width_cm должен быть больше 0")
    private Integer widthCm;

    @JsonProperty("height_cm")
    @Positive(message = "height_cm должен быть больше 0")
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    @Positive(message = "weight_per_unit_kg должен быть больше 0")
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    @Positive(message = "volume_per_unit_m3 должен быть больше 0")
    private BigDecimal volumePerUnitM3;

    @JsonProperty("site_id")
    private String siteId;

    @JsonProperty("storage_conditions")
    private String storageConditions;

    /**
     * Признак того, что {@code storage_conditions} пришёл в запросе (в том числе
     * как явный {@code null}). В JSON не участвует.
     */
    @JsonIgnore
    private boolean storageConditionsPresent;

    @JsonProperty("loading_required")
    private Boolean loadingRequired;

    @JsonProperty("unloading_required")
    private Boolean unloadingRequired;

    @Valid
    private List<WarehouseItemPhotoRequestDto> photos;

    /**
     * Обычный сеттер + отметка о том, что поле пришло в запросе: Jackson зовёт
     * его и для значения, и для явного {@code null}, но не зовёт, если поля в
     * теле нет.
     */
    public void setDescription(String description) {
        this.description = description;
        this.descriptionPresent = true;
    }

    public void setStorageConditions(String storageConditions) {
        this.storageConditions = storageConditions;
        this.storageConditionsPresent = true;
    }
}

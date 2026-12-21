package com.vci_material_share.vci_material_share.dto.warehouse;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Частичное обновление позиции склада: отсутствующие поля не меняются, "
        + "description/storage_conditions можно очистить явным null")
public class WarehouseItemUpdateRequestDto {

    @JsonProperty("category_id")
    @Schema(description = "Новый ID листовой категории", example = "12", nullable = true)
    private Integer categoryId;

    @Schema(description = "Новое название", example = "Цемент М500", nullable = true)
    private String title;

    @Schema(description = "Новое описание; явный null очищает поле", nullable = true)
    private String description;

    /**
     * Признак того, что {@code description} пришёл в запросе (в том числе как
     * явный {@code null}). Позволяет отличить «не передано» от «очистить».
     * В JSON не участвует и выставляется только сеттером {@link #setDescription(String)}.
     */
    @JsonIgnore
    private boolean descriptionPresent;

    @Schema(description = "Новое состояние: NEW, USED, REMAINS (регистр не важен)", example = "USED",
            allowableValues = { "NEW", "USED", "REMAINS" }, nullable = true)
    private String condition;

    @Schema(description = "Новое количество", example = "8.0", nullable = true)
    private BigDecimal quantity;

    @Schema(description = "Новая единица: KG, T, M2, M3, PCS, BAG, PALLET, L (регистр не важен)", example = "KG",
            allowableValues = { "KG", "T", "M2", "M3", "PCS", "BAG", "PALLET", "L" }, nullable = true)
    private String unit;

    @JsonProperty("length_cm")
    @Positive(message = "length_cm должен быть больше 0")
    @Schema(description = "Новая длина, см (> 0)", example = "40", nullable = true)
    private Integer lengthCm;

    @JsonProperty("width_cm")
    @Positive(message = "width_cm должен быть больше 0")
    @Schema(description = "Новая ширина, см (> 0)", example = "30", nullable = true)
    private Integer widthCm;

    @JsonProperty("height_cm")
    @Positive(message = "height_cm должен быть больше 0")
    @Schema(description = "Новая высота, см (> 0)", example = "15", nullable = true)
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    @Positive(message = "weight_per_unit_kg должен быть больше 0")
    @Schema(description = "Новый вес единицы, кг (> 0)", example = "50.0", nullable = true)
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    @Positive(message = "volume_per_unit_m3 должен быть больше 0")
    @Schema(description = "Новый объём единицы, м³ (> 0)", example = "0.018", nullable = true)
    private BigDecimal volumePerUnitM3;

    @JsonProperty("site_id")
    @Schema(description = "ID активной площадки того же владельца", format = "uuid",
            example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4", nullable = true)
    private String siteId;

    @JsonProperty("storage_conditions")
    @Schema(description = "Новые условия хранения; явный null очищает поле", nullable = true)
    private String storageConditions;

    /**
     * Признак того, что {@code storage_conditions} пришёл в запросе (в том числе
     * как явный {@code null}). В JSON не участвует.
     */
    @JsonIgnore
    private boolean storageConditionsPresent;

    @JsonProperty("loading_required")
    @Schema(description = "Требуется погрузка", example = "true", nullable = true)
    private Boolean loadingRequired;

    @JsonProperty("unloading_required")
    @Schema(description = "Требуется разгрузка", example = "false", nullable = true)
    private Boolean unloadingRequired;

    @Valid
    @Schema(description = "Полная замена набора фотографий: URL уникальны, sort_order 0..4, значение 0 обязательно",
            nullable = true)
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

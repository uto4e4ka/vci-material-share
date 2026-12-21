package com.vci_material_share.vci_material_share.dto.request;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Строка публикуемой продажи")
public class RequestItemRequestDto {
    @NotBlank
    @JsonProperty("warehouse_item_id")
    @Schema(description = "ID позиции склада активного контекста", format = "uuid",
            example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
    private String warehouseItemId;

    @NotNull
    @Positive
    @JsonProperty("price_per_unit")
    @Schema(description = "Цена за единицу, больше 0", example = "1250.50")
    private BigDecimal pricePerUnit;
    
    @Positive
    @JsonProperty("min_quantity")
    @Schema(description = "Минимальная партия. Если не передана — 1. Должна быть больше 0 и не больше остатка "
            + "позиции.", example = "1", nullable = true)
    private Integer minQuantity;
}

package com.vci_material_share.vci_material_share.dto.request;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonProperty;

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
public class RequestItemRequestDto {
    @NotBlank
    @JsonProperty("warehouse_item_id")
    private String warehouseItemId;

    @NotNull
    @Positive
    @JsonProperty("price_per_unit")
    private BigDecimal pricePerUnit;
    
    @Positive
    @JsonProperty("min_quantity")
    private Integer minQuantity;
}

package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RequestItemPatchDto {

    @NotNull
    private UUID id;

    @JsonProperty("price_per_unit")
    @DecimalMin(value = "0.0", inclusive = false)
    private BigDecimal pricePerUnit;

    @JsonProperty("min_quantity")
    @DecimalMin(value = "0.0", inclusive = false)
    private BigDecimal minQuantity;

}


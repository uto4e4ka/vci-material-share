package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Строка PATCH-запроса: меняются только цена и минимальная партия")
public class RequestItemPatchDto {

    @NotNull
    @Schema(description = "ID строки лота (RequestItemDto.id). Должен принадлежать изменяемому лоту.",
            example = "6f6f0d0e-4b1f-4d5a-9c7e-0a1b2c3d4e5f")
    private UUID id;

    @JsonProperty("price_per_unit")
    @DecimalMin(value = "0.0", inclusive = false)
    @Schema(description = "Новая цена за единицу, больше 0", example = "1300.00", nullable = true)
    private BigDecimal pricePerUnit;

    @JsonProperty("min_quantity")
    @DecimalMin(value = "0.0", inclusive = false)
    @Schema(description = "Новая минимальная партия: больше 0 и не больше остатка позиции", example = "2",
            nullable = true)
    private BigDecimal minQuantity;

}

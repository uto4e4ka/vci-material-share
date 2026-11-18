package com.vci_material_share.vci_material_share.dto.site;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Location {
    @NotNull(message = "Укажите корректную точку на карте")
    @DecimalMin(value = "-90.0", message = "Укажите корректную точку на карте")
    @DecimalMax(value = "90.0", message = "Укажите корректную точку на карте")
    private Double lat;
    @NotNull(message = "Укажите корректную точку на карте")
    @DecimalMin(value = "-180.0", message = "Укажите корректную точку на карте")
    @DecimalMax(value = "180.0", message = "Укажите корректную точку на карте")
    private Double lon;
}

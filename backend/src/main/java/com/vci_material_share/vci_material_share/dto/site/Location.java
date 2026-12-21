package com.vci_material_share.vci_material_share.dto.site;

import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Точка на карте площадки")
public class Location {
    @NotNull(message = "Укажите корректную точку на карте")
    @DecimalMin(value = "-90.0", message = "Укажите корректную точку на карте")
    @DecimalMax(value = "90.0", message = "Укажите корректную точку на карте")
    @Schema(description = "Широта, -90..90", example = "55.75")
    private Double lat;

    @NotNull(message = "Укажите корректную точку на карте")
    @DecimalMin(value = "-180.0", message = "Укажите корректную точку на карте")
    @DecimalMax(value = "180.0", message = "Укажите корректную точку на карте")
    @Schema(description = "Долгота, -180..180", example = "37.62")
    private Double lon;
}

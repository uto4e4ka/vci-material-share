package com.vci_material_share.vci_material_share.dto.warehouse;


import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Фотография позиции склада")
public class WarehouseItemPhotoDto {
    @Schema(description = "ID фотографии", format = "uuid", example = "0d0f9a2b-3b1c-4d6e-8f7a-1234567890ab")
    private String id;

    @Schema(description = "Публичный URL фотографии",
            example = "http://localhost:9000/product-images/products/user/1/photo.jpg")
    private String url;

    @JsonProperty("sort_order")
    @Schema(description = "Порядок фотографии, 0..4", example = "0")
    private Short sortOrder;
}

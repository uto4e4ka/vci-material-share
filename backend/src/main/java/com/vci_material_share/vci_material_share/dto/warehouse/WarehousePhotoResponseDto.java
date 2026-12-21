package com.vci_material_share.vci_material_share.dto.warehouse;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Результат загрузки фотографии")
public class WarehousePhotoResponseDto {
    @Schema(description = "Публичный URL загруженной фотографии",
            example = "http://localhost:9000/product-images/products/user/1/photo.jpg")
    private String url;
}

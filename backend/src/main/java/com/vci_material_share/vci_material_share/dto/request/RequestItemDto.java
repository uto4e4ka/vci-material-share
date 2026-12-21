package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Строка лота/заявки на вывоз")
public class RequestItemDto {
    @Schema(description = "ID строки (используется в PATCH)", example = "6f6f0d0e-4b1f-4d5a-9c7e-0a1b2c3d4e5f")
    private UUID id;

    @JsonProperty("warehouse_item_id")
    @Schema(description = "ID позиции склада", example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
    private UUID warehouseItemId;

    @JsonProperty("price_per_unit")
    @Schema(description = "Цена за единицу", example = "1250.50")
    private BigDecimal pricePerUnit;

    @JsonProperty("min_quantity")
    @Schema(description = "Минимальная партия", example = "1")
    private BigDecimal minQuantity;

    @Schema(description = "Название позиции склада", example = "Цемент М500")
    private String title;

    @Schema(description = "Количество в позиции склада", example = "10.0")
    private BigDecimal quantity;

    @Schema(description = "Единица измерения: KG, T, M2, M3, PCS, BAG, PALLET, L", example = "KG")
    private Unit unit;

    @JsonProperty("free_quantity")
    @Schema(description = "Свободное количество: остаток минус подтверждённые сделки", example = "10.0")
    private BigDecimal freeQuantity;

    @JsonProperty("site_id")
    @Schema(description = "ID площадки позиции", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
    private UUID siteId;

    @JsonProperty("site_name")
    @Schema(description = "Название площадки позиции", example = "Склад на Ленина")
    private String siteName;

}

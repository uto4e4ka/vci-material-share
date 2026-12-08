package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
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
public class RequestItemDto {
    private UUID id;
    @JsonProperty("warehouse_item_id")
    private UUID warehouseItemId;

    @JsonProperty("price_per_unit")
    private BigDecimal pricePerUnit;
    @JsonProperty("min_quantity")
    private BigDecimal minQuantity;

    private String title; //вычисляется через warehouseitem
    private BigDecimal quantity; //скорее всего тоже из warehouseitem
    private Unit unit;

    @JsonProperty("free_quantity")
    private BigDecimal freeQuantity;

    @JsonProperty("site_id")
    private UUID siteId;
    @JsonProperty("site_name")
    private String siteName;

}

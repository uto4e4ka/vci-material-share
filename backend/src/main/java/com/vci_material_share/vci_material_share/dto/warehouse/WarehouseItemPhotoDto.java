package com.vci_material_share.vci_material_share.dto.warehouse;


import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class WarehouseItemPhotoDto {
    private String id;
    private String url;
    @JsonProperty("sort_order")
    private Short sortOrder;
}

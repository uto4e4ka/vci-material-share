package com.vci_material_share.vci_material_share.dto.warehouse;

import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class WarehouseItemPhotoRequestDto {

    @NotBlank(message = "url не может быть пустым")
    private String url;

    @NotNull(message = "sort_order обязателен для заполнения")
    @JsonProperty("sort_order")
    @Min(value = 0, message = "sort_order должен быть от 0 до 4")
    @Max(value = 4, message = "sort_order должен быть от 0 до 4")
    private Integer sortOrder;
}
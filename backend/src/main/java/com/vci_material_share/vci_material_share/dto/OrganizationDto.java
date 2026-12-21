package com.vci_material_share.vci_material_share.dto;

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
@Schema(description = "Организация пользователя")
public class OrganizationDto {
    @Schema(description = "ID организации", format = "uuid", example = "6f1a2b3c-4d5e-6f70-8192-a3b4c5d6e7f8")
    private String id;

    @Schema(description = "Название организации", example = "ООО «Пример»")
    private String name;

    @Schema(description = "ИНН", example = "7701234567")
    private String inn;

    @Schema(description = "Адрес", example = "Москва, ул. Ленина, 1")
    private String address;

    @Schema(description = "Телефон", example = "+7 000 000-00-00")
    private String phone;

    @JsonProperty("created_at")
    @Schema(description = "Дата создания (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String createdAt;
}

package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data 
@Builder 
@AllArgsConstructor 
@NoArgsConstructor
@Schema(description = "Локальный профиль пользователя")
public class UserDto {
    @Schema(description = "ID пользователя", format = "uuid", example = "ebd51131-b57a-4ea3-9fc9-58f29c39ed44")
    private String id;

    @JsonProperty("is_admin")
    @Schema(description = "Является ли администратором", example = "false")
    private boolean admin;

    @JsonProperty("keycloak_id")
    @Schema(description = "Keycloak ID (sub из JWT)", format = "uuid",
            example = "d822bd45-f863-4c7e-8ecf-f6e4e906af35")
    private String keycloakId;

    @Schema(description = "Телефон", example = "+7 000 000-00-00")
    private String phone;

    @Schema(description = "Email", example = "user@example.com")
    private String email;

    @JsonProperty("full_name")
    @Schema(description = "Полное имя", example = "Тестовый пользователь")
    private String fullName;

    @JsonProperty("company_name")
    @Schema(description = "Организации пользователя (в ответе используется имя поля company_name)")
    private List<OrganizationDto> organisations;

    @JsonProperty("created_at")
    @Schema(description = "Дата создания (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String createdAt;
}

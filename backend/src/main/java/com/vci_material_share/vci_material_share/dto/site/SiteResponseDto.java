package com.vci_material_share.vci_material_share.dto.site;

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
@Schema(description = "Площадка")
public class SiteResponseDto {
    @Schema(description = "ID площадки", example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
    private String id;

    @JsonProperty("owner_user_id")
    @Schema(description = "Владелец-пользователь в личном контексте", format = "uuid", nullable = true)
    private String ownerUserId;

    @JsonProperty("owner_org_id")
    @Schema(description = "Владелец-организация в организационном контексте", format = "uuid", nullable = true)
    private String ownerOrganizationId;

    @Schema(description = "Название площадки", example = "Склад на Ленина")
    private String name;

    @JsonProperty("address_text")
    @Schema(description = "Адрес площадки", example = "Москва, ул. Ленина, 1")
    private String addressText;

    @Schema(description = "Координаты площадки")
    private Location location;

    @JsonProperty("is_active")
    @Schema(description = "Активна ли площадка", example = "true")
    private boolean active;

    @JsonProperty("created_at")
    @Schema(description = "Дата создания (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String createdAt;

    @JsonProperty("updated_at")
    @Schema(description = "Дата изменения (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String updateAt;

    @JsonProperty("positions_count")
    @Schema(description = "Число неудалённых позиций склада на площадке", example = "3")
    private long positionCount;

    @JsonProperty("has_active_deals")
    @Schema(description = "Есть ли активные сделки по позициям площадки", example = "false")
    private boolean hasActiveDeals;
}

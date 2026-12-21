package com.vci_material_share.vci_material_share.dto.warehouse;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Позиция склада")
public class WarehouseItemResponseDto {

    @Schema(description = "ID позиции", example = "b7e6a1f2-1c2d-4e3f-9a0b-1234567890ab")
    private String id;

    @JsonProperty("owner_user_id")
    @Schema(description = "Владелец-пользователь в личном контексте", format = "uuid", nullable = true)
    private String ownerUserId;

    @JsonProperty("owner_org_id")
    @Schema(description = "Владелец-организация в организационном контексте", format = "uuid", nullable = true)
    private String ownerOrganizationId;

    @JsonProperty("created_by")
    @Schema(description = "ID пользователя, создавшего позицию", format = "uuid")
    private String createdBy;

    @JsonProperty("category_id")
    @Schema(description = "ID категории", example = "12")
    private Integer categoryId;

    @JsonProperty("category_name")
    @Schema(description = "Название категории", example = "Цемент")
    private String categoryName;

    @JsonProperty("side_id")
    @Schema(description = "ID площадки позиции", format = "uuid",
            example = "8ae3b184-43da-44e1-a35e-e39bb6b081e4")
    private String siteId;

    @JsonProperty("site_name")
    @Schema(description = "Название площадки", example = "Склад на Ленина")
    private String siteName;

    @JsonProperty("site_is_active")
    @Schema(description = "Активна ли площадка позиции", example = "true")
    private Boolean siteIsActive;

    @Schema(description = "Название позиции", example = "Цемент М500")
    private String title;

    @Schema(description = "Описание", nullable = true)
    private String description;

    @Schema(description = "Состояние: NEW, USED, REMAINS", example = "NEW")
    private String condition;

    @Schema(description = "Количество", example = "10.0")
    private BigDecimal quantity;

    @Schema(description = "Единица измерения: KG, T, M2, M3, PCS, BAG, PALLET, L", example = "KG")
    private Unit unit;

    @JsonProperty("length_cm")
    @Schema(description = "Длина, см", example = "40")
    private Integer lengthCm;

    @JsonProperty("width_cm")
    @Schema(description = "Ширина, см", example = "30")
    private Integer widthCm;

    @JsonProperty("height_cm")
    @Schema(description = "Высота, см", example = "15")
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    @Schema(description = "Вес единицы, кг", example = "50.0")
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    @Schema(description = "Объём единицы, м³", example = "0.018")
    private BigDecimal volumePerUnitM3;

    @JsonProperty("storage_conditions")
    @Schema(description = "Условия хранения", nullable = true)
    private String storageConditions;

    @JsonProperty("loading_required")
    @Schema(description = "Требуется погрузка", example = "false")
    private Boolean loadingRequired;

    @JsonProperty("unloading_required")
    @Schema(description = "Требуется разгрузка", example = "false")
    private Boolean unloadingRequired;

    @Schema(description = "Фотографии позиции")
    private List<WarehouseItemPhotoDto> photos;

    @JsonProperty("deleted_at")
    @Schema(description = "Дата мягкого удаления (ISO-8601); null у активной позиции", nullable = true,
            example = "2026-12-21T12:00:00Z")
    private String deletedAt;

    @JsonProperty("created_at")
    @Schema(description = "Дата создания (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String createdAt;

    @JsonProperty("updated_at")
    @Schema(description = "Дата изменения (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String updatedAt;

    @JsonProperty("ui_status")
    @Schema(description = "UI-статус позиции: free, in_lot, in_removal", example = "free")
    private String uiStatus;

    @JsonProperty("ui_status_label")
    @Schema(description = "Человекочитаемый UI-статус", example = "свободна")
    private String uiStatusLabel;

    @JsonProperty("has_active_sell")
    @Schema(description = "Позиция участвует в активной продаже", example = "false")
    private Boolean hasActiveSell;

    @JsonProperty("has_active_deals")
    @Schema(description = "По позиции есть активные сделки", example = "false")
    private Boolean hasActiveDeals;

    @JsonProperty("can_edit")
    @Schema(description = "Позицию можно редактировать (нет активных сделок и она не удалена)", example = "true")
    private Boolean canEdit;

    @JsonProperty("can_delete")
    @Schema(description = "Позицию можно удалить (нет активных сделок и активной продажи, она не удалена)",
            example = "true")
    private Boolean canDelete;
}

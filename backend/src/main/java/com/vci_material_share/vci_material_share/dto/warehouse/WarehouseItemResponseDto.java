package com.vci_material_share.vci_material_share.dto.warehouse;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.Enum.ResponseEnum.UiStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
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
public class WarehouseItemResponseDto {

    private String id;

    @JsonProperty("owner_user_id")
    private String ownerUserId;

    @JsonProperty("owner_org_id")
    private String ownerOrganizationId;

    @JsonProperty("created_by")
    private String createdBy;

    @JsonProperty("category_id")
    private Integer categoryId;

    @JsonProperty("category_name")
    private String categoryName;

    @JsonProperty("side_id")
    private String siteId;

    @JsonProperty("site_name")
    private String siteName;

    @JsonProperty("site_is_active")
    private Boolean siteIsActive;

    private String title;

    private String description;

    private String condition;

    private BigDecimal quantity;

    private Unit unit;

    @JsonProperty("length_cm")
    private Integer lengthCm;

    @JsonProperty("width_cm")
    private Integer widthCm;

    @JsonProperty("height_cm")
    private Integer heightCm;

    @JsonProperty("weight_per_unit_kg")
    private BigDecimal weightPerUnitKg;

    @JsonProperty("volume_per_unit_m3")
    private BigDecimal volumePerUnitM3;

    @JsonProperty("storage_conditions")
    private String storageConditions;

    @JsonProperty("loading_required")
    private Boolean loadingRequired;

    @JsonProperty("unloading_required")
    private Boolean unloadingRequired;

    private List<WarehouseItemPhotoDto> photos;

    @JsonProperty("deleted_at")
    private String deletedAt;

    @JsonProperty("created_at")
    private String createdAt;

    @JsonProperty("updated_at")
    private String updatedAt;

    @JsonProperty("ui_status")
    private String uiStatus;

    @JsonProperty("ui_status_label")
    private String uiStatusLabel;

    @JsonProperty("has_active_sell")
    private Boolean hasActiveSell;

    @JsonProperty("has_active_deals")
    private Boolean hasActiveDeals;

    @JsonProperty("can_edit")
    private Boolean canEdit;

    @JsonProperty("can_delete")
    private Boolean canDelete;
}

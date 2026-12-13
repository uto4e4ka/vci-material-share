package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RequestResponseDto {
    private UUID id;
    private RequestKind kind;
    private RequestStatus status;
    @JsonProperty("sale_type")
    private SaleType saleType;
    @JsonProperty("owner_user_id")
    private UUID ownerUserId;
    @JsonProperty("owner_org_id")
    private UUID ownerOrgId;

    @JsonProperty("created_by")
    private UUID createdBy;
    @JsonProperty("created_at")
    private String createdAt;
    @JsonProperty("updated_at")
    private String updatedAt;

    @JsonProperty("pickup_available")
    private Boolean pickupAvailable;
    @JsonProperty("delivery_available")
    private Boolean deliveryAvailable;

    // У лота дат нет: поля не сериализуются, чтобы не менять контракт «Лоты» [BE].
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("deadline_at")
    private String deadlineAt;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("desired_date")
    private String desiredDate;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("desired_time")
    private String desiredTime;

    @JsonProperty("has_deals")
    private Boolean hasDeals;
    @JsonProperty("has_active_deals")
    private Boolean hasActiveDeals;

    private List<RequestItemDto> items;
}

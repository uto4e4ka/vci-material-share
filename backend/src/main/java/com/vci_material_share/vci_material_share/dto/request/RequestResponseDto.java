package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import io.swagger.v3.oas.annotations.media.Schema;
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
@Schema(description = "Лот или заявка на вывоз")
public class RequestResponseDto {
    @Schema(description = "ID продажи", example = "4a7bd8c1-3b2e-4f5a-8c9d-0123456789ab")
    private UUID id;

    @Schema(description = "Вид продажи: SELL", example = "SELL")
    private RequestKind kind;

    @Schema(description = "Статус: ACTIVE, FULFILLED, EXPIRED, CANCELLED или BLOCKED", example = "ACTIVE")
    private RequestStatus status;

    @JsonProperty("sale_type")
    @Schema(description = "LOT — лот без срока, REMOVAL — заявка на вывоз со сроком", example = "LOT")
    private SaleType saleType;

    @JsonProperty("owner_user_id")
    @Schema(description = "Владелец-пользователь в личном контексте", format = "uuid", nullable = true)
    private UUID ownerUserId;

    @JsonProperty("owner_org_id")
    @Schema(description = "Владелец-организация в организационном контексте", format = "uuid", nullable = true)
    private UUID ownerOrgId;

    @JsonProperty("created_by")
    @Schema(description = "ID пользователя, создавшего продажу", format = "uuid")
    private UUID createdBy;

    @JsonProperty("created_at")
    @Schema(description = "Дата создания (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String createdAt;

    @JsonProperty("updated_at")
    @Schema(description = "Дата последнего изменения (ISO-8601)", example = "2026-12-21T12:00:00Z")
    private String updatedAt;

    @JsonProperty("pickup_available")
    @Schema(description = "Доступен самовывоз", example = "true")
    private Boolean pickupAvailable;

    @JsonProperty("delivery_available")
    @Schema(description = "Доступна доставка", example = "false")
    private Boolean deliveryAvailable;

    // У лота дат нет: поля не сериализуются, чтобы не менять контракт «Лоты» [BE].
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("deadline_at")
    @Schema(description = "Только для REMOVAL: срок актуальности в UTC (ISO-8601). В лоте поле отсутствует.",
            example = "2026-12-31T14:00:00Z", nullable = true)
    private String deadlineAt;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("desired_date")
    @Schema(description = "Только для REMOVAL: желаемая дата вывоза (YYYY-MM-DD). В лоте поле отсутствует.",
            example = "2026-12-30", nullable = true)
    private String desiredDate;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonProperty("desired_time")
    @Schema(description = "Только для REMOVAL: желаемое время вывоза (HH:mm). В лоте поле отсутствует.",
            example = "10:30", nullable = true)
    private String desiredTime;

    @JsonProperty("has_deals")
    @Schema(description = "Есть ли по продаже сделки в любом статусе", example = "false")
    private Boolean hasDeals;

    @JsonProperty("has_active_deals")
    @Schema(description = "Есть ли активные сделки (proposed, requested, confirmed)", example = "false")
    private Boolean hasActiveDeals;

    @Schema(description = "Строки продажи")
    private List<RequestItemDto> items;
}

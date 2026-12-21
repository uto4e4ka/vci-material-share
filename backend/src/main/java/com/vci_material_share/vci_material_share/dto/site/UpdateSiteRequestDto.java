package com.vci_material_share.vci_material_share.dto.site;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.common.validation.NotBlankIfPresent;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Частичное обновление площадки: непереданные поля не меняются")
public class UpdateSiteRequestDto {
    @NotBlankIfPresent(message = "Введите название")
    @Schema(description = "Название площадки; если передан — непустой", example = "Склад № 2", nullable = true)
    private String name;

    @JsonProperty("address_text")
    @NotBlankIfPresent(message = "Введите адрес")
    @Schema(description = "Адрес площадки; если передан — непустой", example = "Москва, ул. Ленина, 2",
            nullable = true)
    private String addressText;

    @Valid
    @Schema(description = "Координаты площадки; при активных сделках менять нельзя (409)", nullable = true)
    private Location location;

    // Поля ниже не изменяются этим запросом: они принимаются только для того,
    // чтобы вернуть документированную ошибку 400 вместо generic-ошибки Jackson.
    @JsonProperty("is_active")
    @Schema(description = "Не изменяется этим запросом: передача значения возвращает 400 "
            + "«Статус меняется отдельным действием»", nullable = true, accessMode = Schema.AccessMode.WRITE_ONLY)
    private Boolean isActive;

    @JsonProperty("owner_user_id")
    @Schema(description = "Не изменяется этим запросом: передача значения возвращает 400 "
            + "«Владельца площадки изменить нельзя»", nullable = true, accessMode = Schema.AccessMode.WRITE_ONLY)
    private String ownerUserId;

    @JsonProperty("owner_org_id")
    @Schema(description = "Не изменяется этим запросом: передача значения возвращает 400 "
            + "«Владельца площадки изменить нельзя»", nullable = true, accessMode = Schema.AccessMode.WRITE_ONLY)
    private String ownerOrganizationId;
}

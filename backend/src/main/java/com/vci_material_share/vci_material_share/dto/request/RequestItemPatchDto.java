package com.vci_material_share.vci_material_share.dto.request;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Строка PATCH-запроса продажи.
 *
 * <p>Менять можно только цену и минимальную партию строки. Даты и любые
 * другие поля запрещены контрактом, поэтому они принимаются в DTO, чтобы
 * сервис вернул документированный текст ошибки вместо generic-ответа
 * десериализации Jackson.</p>
 */
@Data
@NoArgsConstructor
@Schema(description = "Строка PATCH-запроса: меняются только цена и минимальная партия; даты и любые "
        + "другие поля отклоняются с 400")
public class RequestItemPatchDto {

    @Schema(description = "ID строки лота (RequestItemDto.id). Должен принадлежать изменяемому лоту; "
            + "отсутствие или чужой id → 400 «Это поле изменить нельзя»",
            example = "6f6f0d0e-4b1f-4d5a-9c7e-0a1b2c3d4e5f")
    private UUID id;

    @JsonProperty("price_per_unit")
    @Schema(description = "Новая цена за единицу, больше 0", example = "1300.00", nullable = true)
    private BigDecimal pricePerUnit;

    @JsonProperty("min_quantity")
    @Schema(description = "Новая минимальная партия: больше 0 и не больше остатка позиции", example = "2",
            nullable = true)
    private BigDecimal minQuantity;

    @JsonProperty("deadline_at")
    @Schema(description = "Запрещено менять после публикации: передача возвращает 400 "
            + "«Срок и даты после публикации изменить нельзя»", nullable = true)
    private String deadlineAt;

    @JsonProperty("desired_date")
    @Schema(description = "Запрещено менять после публикации: передача возвращает 400 "
            + "«Срок и даты после публикации изменить нельзя»", nullable = true)
    private String desiredDate;

    @JsonProperty("desired_time")
    @Schema(description = "Запрещено менять после публикации: передача возвращает 400 "
            + "«Срок и даты после публикации изменить нельзя»", nullable = true)
    private String desiredTime;

    @JsonIgnore
    @Schema(hidden = true)
    private Boolean deadlineAtPresent;

    @JsonIgnore
    @Schema(hidden = true)
    private Boolean desiredDatePresent;

    @JsonIgnore
    @Schema(hidden = true)
    private Boolean desiredTimePresent;

    /**
     * Любые поля, не входящие в контракт PATCH: kind, status, owner_*,
     * состав строк, comment и т.п. Собираются any-setter'ом Jackson.
     */
    @JsonIgnore
    @Schema(hidden = true)
    private Map<String, Object> forbiddenFields = new LinkedHashMap<>();

    @JsonAnySetter
    public void putForbiddenField(String name, Object value) {
        if (forbiddenFields == null) {
            forbiddenFields = new LinkedHashMap<>();
        }
        forbiddenFields.put(name, value);
    }

    public void setDeadlineAt(String deadlineAt) {
        this.deadlineAt = deadlineAt;
        this.deadlineAtPresent = Boolean.TRUE;
    }

    public void setDesiredDate(String desiredDate) {
        this.desiredDate = desiredDate;
        this.desiredDatePresent = Boolean.TRUE;
    }

    public void setDesiredTime(String desiredTime) {
        this.desiredTime = desiredTime;
        this.desiredTimePresent = Boolean.TRUE;
    }

    @JsonIgnore
    public boolean hasDateFields() {
        if (deadlineAt != null || desiredDate != null || desiredTime != null
                || Boolean.TRUE.equals(deadlineAtPresent)
                || Boolean.TRUE.equals(desiredDatePresent)
                || Boolean.TRUE.equals(desiredTimePresent)) {
            return true;
        }
        if (forbiddenFields == null) {
            return false;
        }
        return forbiddenFields.containsKey("deadline_at")
                || forbiddenFields.containsKey("desired_date")
                || forbiddenFields.containsKey("desired_time");
    }

    @JsonIgnore
    public boolean hasForbiddenFields() {
        return forbiddenFields != null && !forbiddenFields.isEmpty();
    }

    public static Builder builder() {
        return new Builder();
    }

    /**
     * Ручной builder: Lombok-конструктор со всеми полями Jackson 3 принимает
     * за property-based creator и тогда не вызывает сеттеры дат, из-за чего
     * нельзя отличить переданный {@code null} от отсутствующего поля.
     */
    public static class Builder {
        private UUID id;
        private BigDecimal pricePerUnit;
        private BigDecimal minQuantity;
        private String deadlineAt;
        private boolean deadlineAtSet;
        private String desiredDate;
        private boolean desiredDateSet;
        private String desiredTime;
        private boolean desiredTimeSet;
        private Map<String, Object> forbiddenFields;

        public Builder id(UUID id) {
            this.id = id;
            return this;
        }

        public Builder pricePerUnit(BigDecimal pricePerUnit) {
            this.pricePerUnit = pricePerUnit;
            return this;
        }

        public Builder minQuantity(BigDecimal minQuantity) {
            this.minQuantity = minQuantity;
            return this;
        }

        public Builder deadlineAt(String deadlineAt) {
            this.deadlineAt = deadlineAt;
            this.deadlineAtSet = true;
            return this;
        }

        public Builder desiredDate(String desiredDate) {
            this.desiredDate = desiredDate;
            this.desiredDateSet = true;
            return this;
        }

        public Builder desiredTime(String desiredTime) {
            this.desiredTime = desiredTime;
            this.desiredTimeSet = true;
            return this;
        }

        public Builder forbiddenFields(Map<String, Object> forbiddenFields) {
            this.forbiddenFields = forbiddenFields;
            return this;
        }

        public RequestItemPatchDto build() {
            RequestItemPatchDto dto = new RequestItemPatchDto();
            dto.setId(id);
            dto.setPricePerUnit(pricePerUnit);
            dto.setMinQuantity(minQuantity);
            if (deadlineAtSet) {
                dto.setDeadlineAt(deadlineAt);
            }
            if (desiredDateSet) {
                dto.setDesiredDate(desiredDate);
            }
            if (desiredTimeSet) {
                dto.setDesiredTime(desiredTime);
            }
            if (forbiddenFields != null) {
                dto.setForbiddenFields(forbiddenFields);
            }
            return dto;
        }
    }
}

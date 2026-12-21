package com.vci_material_share.vci_material_share.dto.request;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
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
@JsonIgnoreProperties(ignoreUnknown = false)
@Schema(description = "Запрос на публикацию продажи: лот (без deadline_at) или заявка на вывоз (с ним)")
public class RequestRequestDto {
    @NotBlank
    @Schema(description = "Вид заявки. При публикации принимается только sell; buy отклоняется с 400. "
            + "Регистр не важен.", example = "sell", allowableValues = { "sell" })
    private String kind;

    @JsonProperty("deadline_at")
    @Schema(description = "Срок актуальности (ISO-8601 с offset). Если передан, создаётся заявка на вывоз; "
            + "без него — лот. Должен быть позже текущего момента.", example = "2026-12-31T18:00:00+04:00",
            nullable = true)
    private String deadlineAt;

    @JsonProperty("desired_date")
    @Schema(description = "Желаемая дата вывоза (YYYY-MM-DD). Обязательна при deadline_at; без deadline_at "
            + "запрещена; не раньше сегодняшней и не позже даты срока.", example = "2026-12-30", nullable = true)
    private String desiredDate;

    @JsonProperty("desired_time")
    @Schema(description = "Желаемое время вывоза (HH:mm, 00:00–23:59). Необязательно и только вместе с "
            + "desired_date.", example = "10:30", nullable = true)
    private String desiredTime;

    @NotNull
    @JsonProperty("pickup_available")
    @Schema(description = "Доступен самовывоз. Обязателен; хотя бы один из pickup_available/delivery_available "
            + "должен быть true.", example = "true")
    private Boolean pickupAvailable;

    @NotNull
    @JsonProperty("delivery_available")
    @Schema(description = "Доступна доставка. Обязателен; хотя бы один из pickup_available/delivery_available "
            + "должен быть true.", example = "false")
    private Boolean deliveryAvailable;

    @Valid
    @NotNull
    @Schema(description = "Позиции склада для публикации. Минимум одна, без дублей; каждая должна принадлежать "
            + "активному контексту, быть неудалённой и не участвовать в активной продаже.")
    private List<RequestItemRequestDto> items;
}

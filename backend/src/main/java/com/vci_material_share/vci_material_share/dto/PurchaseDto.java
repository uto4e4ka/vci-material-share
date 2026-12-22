package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.vci_material_share.vci_material_share.dto.site.Location;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class PurchaseDto {
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Line(@NotNull Integer categoryId, @NotNull @Positive @Digits(integer = 8, fraction = 2)
                       BigDecimal quantity, @NotBlank String unit) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "PurchaseCreate")
    public record Create(@Valid @NotNull Location location,
                         @Schema(type = "integer") @NotNull @Min(1) @Max(100) @Digits(integer = 3, fraction = 0)
                         BigDecimal radiusKm,
                         @NotNull OffsetDateTime deadlineAt, @NotNull LocalDate desiredDate, LocalTime desiredTime,
                         String comment, @NotEmpty List<@NotNull @Valid Line> items) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "PurchaseItem")
    public record Item(UUID id, int categoryId, String categoryName, BigDecimal quantity, String unit) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "PurchaseHeader")
    public record Header(UUID id, String status, OffsetDateTime deadlineAt, LocalDate desiredDate, LocalTime desiredTime,
                         double lat, double lon, int radiusKm, String comment, OffsetDateTime createdAt, long dealsCount) {}

    public record Purchase(@JsonUnwrapped Header header, List<Item> items) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "PurchaseCreated")
    public record Created(@JsonUnwrapped Purchase purchase, int matchedDealsCount) {}

    @Schema(name = "PurchaseCard")
    public record Card(@JsonUnwrapped Purchase purchase, List<DealDto.Details> deals) {}
}

package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.vci_material_share.vci_material_share.dto.site.Location;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class DealDto {
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record OrderInput(@NotNull UUID requestItemId,
                             @NotNull @Positive @Digits(integer = 8, fraction = 2) BigDecimal quantity,
                             @NotNull @Pattern(regexp = "self_pickup|seller_delivery|platform_logistics") String pickupMethod,
                             @Valid Location destinationLocation, String destinationAddress, String comment) {}

    public record ReviewInput(@Schema(type = "integer") @NotNull @Min(1) @Max(5) @Digits(integer = 1, fraction = 0)
                              BigDecimal rating, String comment) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Review(UUID id, String side, int rating, String comment, OffsetDateTime createdAt) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "DealDetails")
    public record Details(UUID id, UUID orderId, String status, String myRole,
                          UUID requestId, UUID requestItemId, UUID warehouseItemId, String itemTitle,
                          String categoryName, String unit, BigDecimal quantity, BigDecimal pricePerUnit,
                          BigDecimal totalPrice, BigDecimal totalWeightKg, String recommendedVehicle,
                          String pickupMethod, String siteName, String siteAddress, String buyerName, String sellerName,
                          OffsetDateTime createdAt, OffsetDateTime confirmedAt, OffsetDateTime completedAt,
                          OffsetDateTime cancelledAt) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "DealCard")
    public record Card(@JsonUnwrapped Details deal, List<String> availableActions, List<Review> reviews) {}
}

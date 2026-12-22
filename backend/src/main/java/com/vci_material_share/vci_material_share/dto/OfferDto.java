package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class OfferDto {
    public record Filter(Double lat, Double lon, int radiusKm, Integer categoryId, String saleType,
                         String sort, String q, int limit) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Offer(UUID requestId, UUID requestItemId, String saleType, String status,
                        OffsetDateTime deadlineAt, LocalDate desiredDate, LocalTime desiredTime,
                        boolean pickupAvailable, boolean deliveryAvailable, UUID warehouseItemId,
                        String title, String description, String condition, String unit, BigDecimal quantity,
                        BigDecimal freeQuantity, BigDecimal pricePerUnit, BigDecimal minQuantity,
                        int categoryId, String categoryName, UUID siteId, String siteName, String addressText,
                        double lat, double lon, Double distanceKm, String ownerName, String photoUrl,
                        boolean isOwn, OffsetDateTime createdAt, @JsonIgnore long total) {}

    public record Results(List<Offer> items, long total) {}
}

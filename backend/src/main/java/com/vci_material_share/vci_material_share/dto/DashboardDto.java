package com.vci_material_share.vci_material_share.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class DashboardDto {
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "DashboardSummary")
    public record Summary(long sitesTotal, long sitesActive, long warehouseTotal, long warehouseFree,
                          long salesActive, long salesLots, long salesRemovals, long purchasesActive,
                          long dealsActive, long dealsCompleted, long organisationsCount) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Task(UUID id, String type, String title, String subtitle, String link, String status,
                       OffsetDateTime createdAt) {}
    public record Tasks(List<Task> items, long total) {}
}

package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.vci_material_share.vci_material_share.common.validation.NotBlankIfPresent;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.time.OffsetDateTime;
import java.util.UUID;

public final class AdminDto {
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Overview(long usersTotal, long usersBlocked, long organisationsTotal, long requestsActive,
                           long requestsBlocked, long dealsTotal, long complaintsOpen, long categoriesTotal) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Category(int id, Integer parentId, String name, String slug) {}
    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CreateCategory(@NotBlank String name, @NotBlank String slug, Integer parentId) {}

    @Getter
    public static class PatchCategory {
        @Setter @NotBlankIfPresent private String name;
        @Setter @NotBlankIfPresent private String slug;
        @JsonProperty("parent_id") private Integer parentId;
        @JsonIgnore private boolean parentPresent;

        @JsonProperty("parent_id")
        public void setParentId(Integer parentId) {
            this.parentId = parentId;
            this.parentPresent = true;
        }
    }

    public record Block(String reason) {}
    public record Decision(String resolution) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record RequestInfo(UUID id, String kind, String status, UUID ownerUserId, UUID ownerOrgId, String ownerName,
                              OffsetDateTime deadlineAt, String comment, String blockedReason, OffsetDateTime createdAt) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record UserInfo(UUID id, String email, String fullName, String phone, boolean isAdmin,
                           OffsetDateTime blockedAt, UUID blockedBy, String blockedReason, OffsetDateTime createdAt) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Complaint(UUID id, UUID authorUserId, UUID targetRequestId, UUID targetUserId, UUID targetOrgId,
                            UUID targetDealId, String reason, String status, UUID handledBy, OffsetDateTime handledAt,
                            String resolution, OffsetDateTime createdAt) {}
}

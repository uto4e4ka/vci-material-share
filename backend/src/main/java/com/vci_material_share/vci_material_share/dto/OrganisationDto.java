package com.vci_material_share.vci_material_share.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;
import tools.jackson.databind.PropertyNamingStrategies;
import tools.jackson.databind.annotation.JsonNaming;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public final class OrganisationDto {
    @Schema(name = "OrganisationCreate")
    public record Create(@NotBlank String name, @Pattern(regexp = "[0-9]{10}([0-9]{2})?") String inn) {}
    public record AddMember(@NotBlank @Email String email) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Transfer(@NotNull UUID newCreatorUserId) {}

    public record Organisations(List<Summary> items) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    @Schema(name = "OrganisationSummary")
    public record Summary(UUID id, String name, String inn, boolean isCreator, long membersCount,
                          OffsetDateTime blockedAt, OffsetDateTime createdAt) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Member(UUID userId, String fullName, String email, boolean isCreator, OffsetDateTime joinedAt) {}

    @Schema(name = "OrganisationCard")
    public record Card(@JsonUnwrapped Summary organisation, List<Member> members) {}
}

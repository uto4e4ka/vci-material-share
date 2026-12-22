package com.vci_material_share.vci_material_share.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import com.vci_material_share.vci_material_share.domain.OrganizationMember;
import com.vci_material_share.vci_material_share.domain.OrganizationMemberId;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMember, OrganizationMemberId> {

    boolean existsByIdOrganizationIdAndIdUserId(UUID organizationId, UUID userId);

    @Query(value = """
            SELECT m.user_id FROM organization_members m JOIN organizations o ON o.id=m.organization_id
            WHERE m.organization_id=:org AND m.user_id=:actor AND o.blocked_at IS NULL FOR SHARE OF o,m
            """, nativeQuery = true)
    Optional<UUID> lockActiveMembership(UUID org, UUID actor);
}

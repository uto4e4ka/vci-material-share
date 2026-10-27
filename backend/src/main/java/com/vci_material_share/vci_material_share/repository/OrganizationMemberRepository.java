package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.OrganizationMember;
import com.vci_material_share.vci_material_share.domain.OrganizationMemberId;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMember, OrganizationMemberId> {

    boolean existsByIdOrganizationIdAndIdUserId(UUID organizationId, UUID userId);
}

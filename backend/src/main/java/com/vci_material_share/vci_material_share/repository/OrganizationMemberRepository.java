package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.OrganizationMember;
import com.vci_material_share.vci_material_share.domain.OrganizationMemberId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OrganizationMemberRepository extends JpaRepository<OrganizationMember, OrganizationMemberId> {
    List<OrganizationMember> findAllByUserId(UUID userId);
}

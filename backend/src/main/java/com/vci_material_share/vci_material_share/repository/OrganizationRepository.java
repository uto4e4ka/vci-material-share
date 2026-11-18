package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.Organization;

public interface OrganizationRepository extends JpaRepository<Organization, UUID>{
    
}

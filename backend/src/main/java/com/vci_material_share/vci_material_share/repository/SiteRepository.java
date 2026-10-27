package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.vci_material_share.vci_material_share.domain.Site;

@Repository 
public interface SiteRepository extends JpaRepository<Site, UUID> {
    
}

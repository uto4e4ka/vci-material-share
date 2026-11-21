package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.WarehousItem;

public interface WarehousItemRepository extends JpaRepository<WarehousItem, UUID> {
    long countBySiteIdAndDeletedAtIsNull(UUID siteId);
}

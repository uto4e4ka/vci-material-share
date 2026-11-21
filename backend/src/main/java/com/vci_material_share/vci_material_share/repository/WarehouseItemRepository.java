package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.WarehousItem;
import org.springframework.stereotype.Repository;

@Repository
public interface WarehouseItemRepository extends JpaRepository<WarehousItem, UUID> {
    long countBySiteIdAndDeletedAtIsNull(UUID siteId);
    //Optional<WarehousItem> findById(UUID id);
}

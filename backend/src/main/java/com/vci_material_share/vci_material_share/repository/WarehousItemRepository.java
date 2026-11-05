package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.vci_material_share.vci_material_share.domain.WarehousItem;

public interface WarehousItemRepository extends JpaRepository<WarehousItem, UUID> {
    @Query("""
            SELECT COUNT(w)
            FROM WarehousItem w
            WHERE (w.ownerUser.id = :ownerUserId OR w.ownerOrganization.id = :ownerOrganizationId)
              AND w.deletedAt IS NULL
            """)
    long countActiveByOwnerUserOrOwnerOrganization(
            @Param("ownerUserId") UUID ownerUserId,
            @Param("ownerOrganizationId") UUID ownerOrganizationId);
}

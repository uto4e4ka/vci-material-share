package com.vci_material_share.vci_material_share.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;

@Repository
public interface SiteRepository extends JpaRepository<Site, UUID>, JpaSpecificationExecutor<Site> {
    @Query(value = "SELECT id FROM sites WHERE id=:id FOR UPDATE", nativeQuery = true)
    UUID lockForChange(UUID id);

    @Query("""
            SELECT COUNT(d) > 0
            FROM Deal d
            WHERE d.sellItem.warehouseItem.site.id = :siteId
              AND d.sellItem.warehouseItem.deletedAt IS NULL
              AND d.status IN :statuses
            """)
    boolean existsActiveDealsBySiteId(
            @Param("siteId") UUID siteId,
            @Param("statuses") List<DealStatus> statuses);
}

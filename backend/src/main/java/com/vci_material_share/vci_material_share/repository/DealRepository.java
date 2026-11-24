package com.vci_material_share.vci_material_share.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.vci_material_share.vci_material_share.domain.Deal;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;

public interface DealRepository extends JpaRepository<Deal, UUID> {
    @Query("""
            SELECT d FROM Deal d
            WHERE d.status IN :statuses
            AND (
                EXISTS (
                    SELECT 1 FROM RequestItem ri
                    WHERE ri.id = d.sellItem.id AND ri.warehouseItem.id = :warehouseId
                )
                OR EXISTS (
                    SELECT 1 FROM RequestItem ri
                    WHERE ri.id = d.buyItem.id AND ri.warehouseItem.id = :warehouseId
                )
            )
            """)
    List<Deal> findAllDealsByWarehouseIdAndDealStatus(
            @Param("warehouseId") UUID warehouseId,
            @Param("statuses") List<DealStatus> statuses);
}

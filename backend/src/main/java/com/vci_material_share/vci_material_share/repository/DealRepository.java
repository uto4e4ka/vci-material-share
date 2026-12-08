package com.vci_material_share.vci_material_share.repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Set;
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


    @Query("""
        SELECT d.sellItem.id AS itemId, COALESCE(SUM(d.quantity), 0) AS total
        FROM Deal d
        WHERE d.sellItem.id IN :itemIds
          AND d.status = :status
        GROUP BY d.sellItem.id
        """)
    List<ConfirmedQtyByItem> sumConfirmedQuantityBySellItemIds(
            @Param("itemIds") Collection<UUID> itemIds,
            @Param("status") DealStatus status
    );
    interface ConfirmedQtyByItem {
        UUID getItemId();
        BigDecimal getTotal();
    }

    @Query("""
    SELECT DISTINCT d.sellItem.request.id
    FROM Deal d
    WHERE d.sellItem.request.id IN :requestIds
    """)
    Set<UUID> findRequestIdsWithAnyDeal(@Param("requestIds") Collection<UUID> requestIds);

    @Query("""
    SELECT DISTINCT d.sellItem.request.id
    FROM Deal d
    WHERE d.sellItem.request.id IN :requestIds
      AND d.status IN :statuses
    """)
    Set<UUID> findRequestIdsWithActiveDeal(@Param("requestIds") Collection<UUID> requestIds,
                                           @Param("statuses") Collection<DealStatus> statuses);

    boolean existsBySellItem_Request_Id(UUID requestId);
    boolean existsBySellItem_Request_IdAndStatusIn(UUID requestId, Collection<DealStatus> statuses);
}

package com.vci_material_share.vci_material_share.repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import org.springframework.stereotype.Repository;

@Repository
public interface WarehouseItemRepository extends JpaRepository<WarehousItem, UUID> {
    @Query(value = "SELECT id FROM warehouse_items WHERE id=:id FOR UPDATE", nativeQuery = true)
    UUID lockForChange(UUID id);

    long countBySiteIdAndDeletedAtIsNull(UUID siteId);

    List<DealStatus> ACTIVE_DEAL_STATUSES =
            List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    /**
     * Есть ли у позиции активная заявка на продажу.
     * Enum'ы передаются параметрами: при @JdbcTypeCode(NAMED_ENUM) литералы
     * в JPQL Hibernate рендерит как строки и падает на приведении к Enum.
     */
    default boolean hasActiveSell(UUID warehouseItemId) {
        return existsByWarehouseItemKindAndStatus(warehouseItemId, RequestKind.SELL, RequestStatus.ACTIVE);
    }

    @Query("""
            SELECT COUNT(ri) > 0
            FROM RequestItem ri
            WHERE ri.warehouseItem.id = :warehouseItemId
              AND ri.kind = :kind
              AND ri.requestStatus = :status
            """)
    boolean existsByWarehouseItemKindAndStatus(
            @Param("warehouseItemId") UUID warehouseItemId,
            @Param("kind") RequestKind kind,
            @Param("status") RequestStatus status);

    /** Есть ли по позиции сделки в активных статусах. */
    default boolean hasActiveDeals(UUID warehouseItemId) {
        return existsByWarehouseItemAndDealStatuses(warehouseItemId, ACTIVE_DEAL_STATUSES);
    }

    @Query("""
            SELECT COUNT(d) > 0
            FROM Deal d
            WHERE d.sellItem.warehouseItem.id = :warehouseItemId
              AND d.status IN :statuses
            """)
    boolean existsByWarehouseItemAndDealStatuses(
            @Param("warehouseItemId") UUID warehouseItemId,
            @Param("statuses") Collection<DealStatus> statuses);

    List<WarehousItem> findAllByOwnerOrganizationIdAndDeletedAtIsNull(UUID organizationId);
    List<WarehousItem> findAllByOwnerUserIdAndDeletedAtIsNull(UUID ownerUserId);
}

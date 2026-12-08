package com.vci_material_share.vci_material_share.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RequestItemRepository extends JpaRepository<RequestItem, UUID>{
    List<RequestItem> findAllByWarehouseItemId(UUID warehouseItemId);
    Optional<RequestItem> findFirstByWarehouseItemIdAndKindAndRequestStatus(
            UUID warehouseItemId,
            RequestKind kind,
            RequestStatus requestStatus
    );

    List<RequestItem> findByRequest_IdIn(Collection<UUID> requestIds);
    List<RequestItem> findByRequest_Id(UUID requestId);

    @Modifying
    @Query("UPDATE RequestItem i SET i.requestStatus = :status WHERE i.request.id = :requestId")
    int updateStatusByRequestId(@Param("requestId") UUID requestId,
                                @Param("status") RequestStatus status);

}

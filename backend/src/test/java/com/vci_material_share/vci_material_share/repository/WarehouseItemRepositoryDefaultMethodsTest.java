package com.vci_material_share.vci_material_share.repository;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.CALLS_REAL_METHODS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;

class WarehouseItemRepositoryDefaultMethodsTest {

    private final WarehouseItemRepository repository =
            mock(WarehouseItemRepository.class, CALLS_REAL_METHODS);

    @Test
    void hasActiveSellChecksOnlyActiveSellRequests() {
        UUID itemId = UUID.randomUUID();
        when(repository.existsByWarehouseItemKindAndStatus(
                itemId, RequestKind.SELL, RequestStatus.ACTIVE)).thenReturn(true);

        assertTrue(repository.hasActiveSell(itemId));

        verify(repository).existsByWarehouseItemKindAndStatus(
                itemId, RequestKind.SELL, RequestStatus.ACTIVE);
    }

    @Test
    void hasActiveDealsChecksOnlyActiveDealStatuses() {
        UUID itemId = UUID.randomUUID();
        when(repository.existsByWarehouseItemAndDealStatuses(itemId,
                List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED)))
                .thenReturn(true);

        assertTrue(repository.hasActiveDeals(itemId));

        verify(repository).existsByWarehouseItemAndDealStatuses(itemId,
                List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED));
    }
}

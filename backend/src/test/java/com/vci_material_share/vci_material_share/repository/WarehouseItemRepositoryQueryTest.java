package com.vci_material_share.vci_material_share.repository;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertFalse;

@SpringBootTest
@Transactional
class WarehouseItemRepositoryQueryTest {

    @Autowired
    private WarehouseItemRepository repository;

    @Test
    void activeStatusQueriesAreExecutable() {
        UUID unknownId = UUID.randomUUID();
        assertFalse(repository.hasActiveDeals(unknownId));
        assertFalse(repository.hasActiveSell(unknownId));
    }
}

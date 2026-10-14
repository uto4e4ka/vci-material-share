package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum LotStatus {
    DRAFT("draft"),
    ACTIVE("active"),
    RESERVED("reserved"),
    SOLD("sold"),
    ARCHIVE("archived");

    @EnumeratedValue
    private final String databaseValue;
}

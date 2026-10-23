package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum ReviewSide {
    BUYER("buyer"),
    SELLER("seller");

    @EnumeratedValue
    private final String databaseValue;
}

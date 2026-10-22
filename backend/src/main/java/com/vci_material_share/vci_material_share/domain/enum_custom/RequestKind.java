package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum RequestKind {
    SELL("sell"),
    BUY("buy");

    @EnumeratedValue
    private final String databaseValue;
}

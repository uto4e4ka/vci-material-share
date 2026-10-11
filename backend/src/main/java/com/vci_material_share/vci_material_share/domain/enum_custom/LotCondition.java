package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor 
public enum LotCondition {
    NEW("new"),
    USED("used"),
    REMAINS("remains"),
    EXPIRED("expired");

    @EnumeratedValue
    private final String databaseValue;
}

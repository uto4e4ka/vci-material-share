package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor 
public enum ItemCondition {
    NEW("new"),
    USED("used"),
    REMAINS("remains");

    @EnumeratedValue
    private final String databaseValue;
}

package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor 
public enum OrderStatus {
    ACTIVE("active"),
    COMPLITED("complited"),
    CANCELLED("canceled");

    @EnumeratedValue
    private final String databaseValue;

}

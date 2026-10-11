package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor 
public enum DealStatus {
    REQUESTED("requested"),
    CONFIRMED("confirmed"),
    REJECTED("rejected"),
    CANCELLED("cancelled"),
    COMPLETED("completed");

    @EnumeratedValue
    private final String databaseValue;
}

package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum RequestStatus {
    ACTIVE("active"),
    FULFILLED("fulfilled"),
    EXPIRED("expired"),
    CANCELLED("cancelled"),
    BLOCKED("blocked");

    @EnumeratedValue
    private final String databaseValue;
}

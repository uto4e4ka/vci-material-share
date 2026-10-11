package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum VehicleType {
    CAR("car"),
    VAN("van"),
    TRUCK_1_5T("truck_1_5t"),
    TRUCK_5T("truck_5t"),
    TRUCK_10T("truck_10t"),
    TRUCK_20T("truck_20t"),
    SPECIAL("special");

    @EnumeratedValue
    private final String databaseValue;
}

package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum Unit {
    KG("kg"),
    T("t"),
    M2("m2"),
    M3("m3"),
    PCS("pcs"),
    BAG("bag"),
    PALLET("pallet"),
    L("l");

    @EnumeratedValue
    private final String databaseValue;
}

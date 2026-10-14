package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum MaterialType {
    REBAR("rebar"),
    DRY_MIX("dry_mix"),
    TILE("tile"),
    PAINT("paint"),
    CONCRETE("concrete"),
    BRICK("brick"),
    WOOD("wood"),
    INSULATION("insulation"),
    OTHER("other");

    @EnumeratedValue
    private final String databaseValue;
}

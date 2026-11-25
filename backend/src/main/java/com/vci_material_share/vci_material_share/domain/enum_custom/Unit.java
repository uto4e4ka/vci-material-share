package com.vci_material_share.vci_material_share.domain.enum_custom;

import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.Locale;

@Slf4j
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

    public static Unit fromString(String value){
        try{
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e){
            log.warn("Invalid unit enum name: " + value);
            throw new InvalidEnumValueException(Unit.class.getSimpleName(), value);
        }
    }
}

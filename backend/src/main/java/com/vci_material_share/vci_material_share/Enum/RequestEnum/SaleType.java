package com.vci_material_share.vci_material_share.Enum.RequestEnum;

import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.Locale;

@Slf4j
@AllArgsConstructor
public enum SaleType {
    ALL("all"),
    LOT("lot"),
    REMOVAL("removal");

    @EnumeratedValue
    private final String databaseValue;

    public static SaleType fromString(String value) {
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e) {
            log.warn("Invalid SaleType enum name: " + value);
            throw new InvalidEnumValueException(SaleType.class.getSimpleName(), value);
        }
    }
}

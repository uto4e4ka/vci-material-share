package com.vci_material_share.vci_material_share.domain.enum_custom;

import ch.qos.logback.classic.Logger;
import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.Locale;

@Slf4j
@AllArgsConstructor
public enum RequestKind {
    SELL("sell"),
    BUY("buy");

    @EnumeratedValue
    private final String databaseValue;

    public static RequestKind fromString(String value) {
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e) {
            log.warn("Invalid RequestKind enum name: " + value);
            throw new InvalidEnumValueException(RequestKind.class.getSimpleName(), value);
        }
    }
}

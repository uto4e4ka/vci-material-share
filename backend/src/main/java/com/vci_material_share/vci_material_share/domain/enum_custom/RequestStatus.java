package com.vci_material_share.vci_material_share.domain.enum_custom;

import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.Locale;

@Slf4j
@AllArgsConstructor
public enum RequestStatus {
    ACTIVE("active"),
    FULFILLED("fulfilled"),
    EXPIRED("expired"),
    CANCELLED("cancelled"),
    BLOCKED("blocked");

    @EnumeratedValue
    private final String databaseValue;

    public static RequestStatus fromString(String value) {
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e) {
            log.warn("Invalid RequestStatus enum name: " + value);
            throw new InvalidEnumValueException(RequestStatus.class.getSimpleName(), value);
        }
    }
}

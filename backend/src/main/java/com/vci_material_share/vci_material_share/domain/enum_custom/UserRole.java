package com.vci_material_share.vci_material_share.domain.enum_custom;

import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public enum UserRole {
    SELLER("seller"),
    BUYER("buyer"),
    BOTH("both"),
    ADMIN("admin");

    @EnumeratedValue
    private final String databaseValue;

    public static UserRole fromString(String value) {
        try {
            return valueOf(value);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new InvalidEnumValueException(UserRole.class.getSimpleName(), value);
        }
    }
}

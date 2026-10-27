package com.vci_material_share.vci_material_share.common.util;

import java.util.UUID;

import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;

public final class UuidUtils {
    private UuidUtils() {
    }

    public static UUID parseUuid(String value, String fieldName) {
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new InvalidUuidException(fieldName, value);
        }
    }
}

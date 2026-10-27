package com.vci_material_share.vci_material_share.common.exception;

public class InvalidUuidException extends RuntimeException {
    public InvalidUuidException(String fieldName, String value) {
        super("Invalid UUID value for " + fieldName + ": '" + value + "'");
    }
}

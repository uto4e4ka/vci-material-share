package com.vci_material_share.vci_material_share.common.exception;

public class InvalidEnumValueException extends RuntimeException{
    public InvalidEnumValueException(String enumName, String value) {
        super("Invalid value '" + value + "' for enum " + enumName);
    }
}

package com.vci_material_share.vci_material_share.domain.enum_custom;

import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.Locale;

@Slf4j
@AllArgsConstructor 
public enum ItemCondition {
    NEW("new"),
    USED("used"),
    REMAINS("remains");

    @EnumeratedValue
    private final String databaseValue;

    public static ItemCondition fromString(String value){
        try{
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException | NullPointerException e){
            log.warn("Invalid ItemCondition enum name: " + value);
            throw new InvalidEnumValueException(ItemCondition.class.getSimpleName(), value);
        }
    }
}

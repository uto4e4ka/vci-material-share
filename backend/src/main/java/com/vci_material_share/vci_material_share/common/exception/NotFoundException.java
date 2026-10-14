package com.vci_material_share.vci_material_share.common.exception;

import java.util.UUID;

public class NotFoundException extends RuntimeException{
    public NotFoundException(String entityName, UUID id){
        super("Entity with name: " + entityName + " with id: " + id.toString() + " not found");
    }
}

package com.vci_material_share.vci_material_share.common.exception;

public class NotFoundException extends RuntimeException{
    public NotFoundException(String entityName, String id){
        super("Entity with name: " + entityName + " with id: " + id + " not found");
    }

    public NotFoundException(String message) {
        super(message);
    }
}

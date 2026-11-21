package com.vci_material_share.vci_material_share.common.exception;

public class InvalidFileTypeException extends RuntimeException{
    public  InvalidFileTypeException(String fileType){
        super("File extension " + fileType + " is not supported");
    }    
}

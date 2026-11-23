package com.vci_material_share.vci_material_share.common.exception;

public class InvalidFileTypeException extends RuntimeException{
    public  InvalidFileTypeException(){
        super("Supported only jpeg, png, webp file extension");
    }    
}

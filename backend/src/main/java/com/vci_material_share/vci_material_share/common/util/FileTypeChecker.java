package com.vci_material_share.vci_material_share.common.util;

import java.io.IOException;
import java.io.InputStream;

import org.apache.tika.Tika;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import com.vci_material_share.vci_material_share.common.exception.InvalidFileTypeException;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class FileTypeChecker {
    private static final Tika TIKA = new Tika();

    public String getRealMimeType(MultipartFile file){
        try (InputStream inputStream = file.getInputStream()) {
            String res = TIKA.detect(inputStream);
            return res.substring(res.indexOf('/') + 1).toLowerCase();
        } catch (IOException e) {
            log.error("Failed to detect MIME type for file '{}'", file.getOriginalFilename(), e);
            throw new InvalidFileTypeException();
        }
    }
}

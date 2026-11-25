package com.vci_material_share.vci_material_share.common.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class MinioUrlBuilder {
    @Value("${minio.public-url}")
    private String publicUrl;
    @Value("${minio.bucket}")
    private String bucketName;

    public String buildPublicUrl(String objectName) {
        String base = publicUrl.endsWith("/") ? publicUrl.substring(0, publicUrl.length() - 1) : publicUrl;
        return String.format("%s/%s/%s", base, bucketName, objectName);
    }
}
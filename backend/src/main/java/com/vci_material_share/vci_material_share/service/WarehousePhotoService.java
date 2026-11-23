package com.vci_material_share.vci_material_share.service;

import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.vci_material_share.vci_material_share.common.util.FileTypeChecker;
import com.vci_material_share.vci_material_share.common.util.MinioUrlBuilder;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehousePhotoResponseDto;
import com.vci_material_share.vci_material_share.repository.WarehouseItemPhotoRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

import io.minio.BucketExistsArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.RemoveObjectArgs;
import io.minio.StatObjectArgs;
import io.minio.errors.ErrorResponseException;
import jakarta.annotation.PostConstruct;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.InvalidFileTypeException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.exception.SavePhtotException;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class WarehousePhotoService {
    private final Set<String> ALLOWED_TYPES = Set.of("JPG", "JPEG", "PNG", "WEBP");

    private final MinioClient minioClient;
    private final FileTypeChecker fileTypeChecker;
    private final UserAccessValidator userAccessValidator;
    private final MinioUrlBuilder minioUrlBuilder;
    private final WarehouseItemPhotoRepository warehouseItemPhotoRepository;

    @Value("${minio.bucket}")
    private String bucketName;

    @PostConstruct
    public void validateBacket() {
        try {
            boolean exists = minioClient.bucketExists(
                    BucketExistsArgs.builder().bucket(bucketName).build());
            if (!exists) {
                throw new IllegalStateException(
                        "MinIO bucket '" + bucketName + "' does not exist. Application cannot start.");
            }
            log.info("MinIO bucket '{}' verified successfully", bucketName);
        } catch (IllegalStateException e) {
            log.error("MinIO bucket '{}' validation failed", bucketName, e);
            throw e;
        } catch (Exception e) {
            log.error("Failed to connect to MinIO or check bucket '{}'", bucketName, e);
            throw new IllegalStateException(
                    "Failed to connect to MinIO or check bucket '" + bucketName + "'", e);
        }
    }

    public WarehousePhotoResponseDto createPhoto(MultipartFile file, String keycloakId, String organizationId) {
        User user = userAccessValidator.requireActiveUser(keycloakId);

        String objectName = "";
        String originalFilename = file.getOriginalFilename();
        String extension = originalFilename.substring(originalFilename.lastIndexOf(".")+1);
        if(!ALLOWED_TYPES.contains(extension.toUpperCase())){
            log.warn("Rejected file type '{}' for file '{}'", extension, file.getOriginalFilename());
            throw new InvalidFileTypeException();
        }

        String fileType = fileTypeChecker.getRealMimeType(file).toUpperCase();
        if (!ALLOWED_TYPES.contains(fileType)) {
            log.warn("Rejected file type '{}' for file '{}'", fileType, file.getOriginalFilename());
            throw new InvalidFileTypeException();
        }

        userAccessValidator.requireNotAdmin(user);
        userAccessValidator.requireActiveUser(keycloakId);
        var context = userAccessValidator.resolveContext(organizationId, keycloakId);

        if (context.getOrganization() != null) {
            objectName = "products/organization/" + context.getOrganization().getId() + "/" + UUID.randomUUID()
                    + "." + extension;
        } else {
            objectName = "products/user/" + context.getUser().getId() + "/" + UUID.randomUUID() + "." + extension;
        }

        try {
            minioClient.putObject(
                    PutObjectArgs.builder()
                            .bucket(bucketName)
                            .object(objectName)
                            .stream(file.getInputStream(), file.getSize(), -1)
                            .contentType(file.getContentType())
                            .build()
                        );
        } catch (Exception e) {
            log.error("Failed to upload photo '{}' to MinIO bucket '{}'", objectName, bucketName, e);
            throw new SavePhtotException();
        }

        return new WarehousePhotoResponseDto(minioUrlBuilder.buildPublicUrl(objectName));
    }

    /**
     * Удаляет фотографию по публичному URL: объект из хранилища MinIO и запись из БД.
     *
     * <p>Сначала удаляется файл, и только затем запись в БД. Если MinIO вернул ошибку,
     * запись остаётся в БД, поэтому «битых» ссылок не возникает. Если объекта в бакете
     * уже нет, операция считается успешной (удаление идемпотентно).</p>
     *
     * @param url публичный URL фотографии (тот, что возвращается при загрузке)
     */
    @Transactional
    public void deletePhoto(String url) {
        if (url == null || url.isBlank()) {
            throw new BusinessException("URL фотографии не может быть пустым");
        }

        WarehouseItemPhoto photo = warehouseItemPhotoRepository.findByUrl(url)
                .orElseThrow(() -> new NotFoundException("Фотография с url: " + url + " не найдена"));

        removeFile(url);
        warehouseItemPhotoRepository.delete(photo);
        log.info("Photo record '{}' deleted from database", photo.getId());
    }

    /**
     * Удаляет только объект из MinIO, не трогая запись в БД.
     *
     * <p>Нужен для очистки файлов, чьи записи уже удалены (или удаляются)
     * в транзакции: вызывается после коммита, чтобы при откате не потерять
     * файлы, на которые остались ссылки. Удаление идемпотентно: отсутствие
     * объекта не считается ошибкой.</p>
     *
     * @param url публичный URL фотографии
     */
    public void removeFile(String url) {
        if (url == null || url.isBlank()) {
            throw new BusinessException("URL фотографии не может быть пустым");
        }

        String objectName = resolveObjectName(url);
        try {
            minioClient.removeObject(
                    RemoveObjectArgs.builder()
                            .bucket(bucketName)
                            .object(objectName)
                            .build());
            log.info("Photo '{}' removed from MinIO bucket '{}'", objectName, bucketName);
        } catch (Exception e) {
            log.error("Failed to remove photo '{}' from MinIO bucket '{}'", objectName, bucketName, e);
            throw new RuntimeException("Ошибка удаления файла из MinIO: " + e.getMessage(), e);
        }
    }

    public boolean fileExists(String url) {
        String objectName = resolveObjectName(url);
        try {
            minioClient.statObject(
                StatObjectArgs.builder()
                    .bucket(bucketName)
                    .object(objectName)
                    .build()
            );
            return true; // Успешный вызов означает существование файла
        } catch (ErrorResponseException e) {
            // NoSuchKey означает, что файл не существует
            if ("NoSuchKey".equals(e.errorResponse().code())) {
                return false;
            }
            // Другие ошибки (например, отсутствие прав, отсутствие бакета и т.д.) следует выбрасывать
            throw new RuntimeException("Ошибка проверки файла: " + e.getMessage(), e);
        } catch (Exception e) {
            // Сетевые исключения и т.д.
            throw new RuntimeException("Ошибка вызова сервиса MinIO: " + e.getMessage(), e);
        }
    }

    /**
     * Извлекает имя объекта в бакете из публичного URL вида
     * {@code <endpoint>/<bucket>/<objectName>}.
     */
    private String resolveObjectName(String url) {
        String marker = "/" + bucketName + "/";
        int start = url.indexOf(marker);
        if (start < 0 || start + marker.length() >= url.length()) {
            throw new BusinessException("Некорректный URL фотографии: " + url);
        }
        return url.substring(start + marker.length());
    }
}

package com.vci_material_share.vci_material_share.dto.warehouse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

class WarehouseItemRequestValidationTest {

    private static ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void setUpValidator() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidatorFactory() {
        validatorFactory.close();
    }

    @Test
    void validRequestHasNoViolations() {
        assertTrue(validator.validate(validRequest()).isEmpty());
    }

    @Test
    void rejectsMissingRequiredFields() {
        assertEquals(
                Set.of(
                        "categoryId",
                        "title",
                        "condition",
                        "quantity",
                        "unit",
                        "lengthCm",
                        "widthCm",
                        "heightCm",
                        "weightPerUnitKg",
                        "volumePerUnitM3",
                        "siteId",
                        "photos"),
                violationFields(validator.validate(new WarehouseItemRequestDto())));
    }

    @Test
    void rejectsBlankTextFields() {
        WarehouseItemRequestDto request = validRequest();
        request.setTitle(" ");
        request.setCondition("");
        request.setUnit(" ");
        request.setSiteId("");

        assertEquals(
                Set.of("title", "condition", "unit", "siteId"),
                violationFields(validator.validate(request)));
    }

    @Test
    void rejectsNonPositiveDimensionsWeightAndVolume() {
        WarehouseItemRequestDto request = validRequest();
        request.setLengthCm(-1);
        request.setWidthCm(0);
        request.setHeightCm(-5);
        request.setWeightPerUnitKg(BigDecimal.ZERO);
        request.setVolumePerUnitM3(new BigDecimal("-0.1"));

        assertEquals(
                Set.of(
                        "lengthCm",
                        "widthCm",
                        "heightCm",
                        "weightPerUnitKg",
                        "volumePerUnitM3"),
                violationFields(validator.validate(request)));
    }

    @Test
    void rejectsPhotoWithoutUrlAndSortOrder() {
        WarehouseItemRequestDto request = validRequest();
        request.setPhotos(List.of(new WarehouseItemPhotoRequestDto()));

        assertEquals(
                Set.of("photos[0].url", "photos[0].sortOrder"),
                violationFields(validator.validate(request)));
    }

    @Test
    void rejectsPhotoSortOrderOutsideZeroToFour() {
        WarehouseItemRequestDto request = validRequest();
        request.setPhotos(List.of(
                WarehouseItemPhotoRequestDto.builder()
                        .url("http://minio.local/first.jpg")
                        .sortOrder((short) -1)
                        .build(),
                WarehouseItemPhotoRequestDto.builder()
                        .url("http://minio.local/second.jpg")
                        .sortOrder((short) 5)
                        .build()));

        assertEquals(
                Set.of("photos[0].sortOrder", "photos[1].sortOrder"),
                violationFields(validator.validate(request)));
    }

    @Test
    void acceptsPhotoSortOrderBoundaries() {
        WarehouseItemRequestDto request = validRequest();
        request.setPhotos(List.of(
                WarehouseItemPhotoRequestDto.builder()
                        .url("http://minio.local/first.jpg")
                        .sortOrder((short) 0)
                        .build(),
                WarehouseItemPhotoRequestDto.builder()
                        .url("http://minio.local/fourth.jpg")
                        .sortOrder((short) 4)
                        .build()));

        assertTrue(validator.validate(request).isEmpty());
    }

    private static WarehouseItemRequestDto validRequest() {
        return WarehouseItemRequestDto.builder()
                .categoryId(7)
                .title("Цемент")
                .description("Описание")
                .condition("NEW")
                .quantity(new BigDecimal("10.00"))
                .unit("KG")
                .lengthCm(100)
                .widthCm(50)
                .heightCm(30)
                .weightPerUnitKg(new BigDecimal("25.500"))
                .volumePerUnitM3(new BigDecimal("0.1500"))
                .siteId(UUID.randomUUID().toString())
                .storageConditions("Сухое помещение")
                .loadingRequired(true)
                .unloadingRequired(false)
                .photos(List.of(WarehouseItemPhotoRequestDto.builder()
                        .url("http://minio.local/photo.jpg")
                        .sortOrder((short) 0)
                        .build()))
                .build();
    }

    private static <T> Set<String> violationFields(Set<ConstraintViolation<T>> violations) {
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }
}

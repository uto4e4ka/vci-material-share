package com.vci_material_share.vci_material_share.dto.site;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

class SiteRequestValidationTest {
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
    void createRequestRejectsBlankTextAndCoordinatesOutsideGeographicRanges() {
        SiteRequestDto request = validCreateRequest();
        request.setName(" ");
        request.setAddressText("");
        request.getLocation().setLon(180.1);
        request.getLocation().setLat(-90.1);

        assertEquals(
                Set.of("name", "addressText", "location.lat", "location.lon"),
                violationFields(validator.validate(request)));
    }

    @Test
    void createRequestRejectsMissingRequiredFields() {
        SiteRequestDto request = new SiteRequestDto();

        assertEquals(
                Set.of("name", "addressText", "location"),
                violationFields(validator.validate(request)));
    }

    @Test
    void createRequestAcceptsGeographicRangeBoundaries() {
        SiteRequestDto request = validCreateRequest();
        request.getLocation().setLon(-180.0);
        request.getLocation().setLat(90.0);

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void updateRequestAllowsOmittedFields() {
        UpdateSiteRequestDto request = new UpdateSiteRequestDto();

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void updateRequestRejectsBlankFieldsWhenPresent() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name(" ")
                .addressText("")
                .build();

        assertEquals(
                Set.of("name", "addressText"),
                violationFields(validator.validate(request)));
    }

    @Test
    void updateRequestAllowsSpacesAndTabsInsideText() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name("Склад  № 2")
                .addressText("Москва,\tул.  Ленина, 1")
                .build();

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void updateRequestValidatesLocationWhenPresent() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(Location.builder()
                        .lat(90.1)
                        .lon(180.1)
                        .build())
                .build();

        assertEquals(
                Set.of("location.lat", "location.lon"),
                violationFields(validator.validate(request)));
    }

    @Test
    void updateRequestRejectsIncompleteLocation() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(Location.builder()
                        .lat(55.75)
                        .build())
                .build();

        assertEquals(
                Set.of("location.lon"),
                violationFields(validator.validate(request)));
    }

    private static SiteRequestDto validCreateRequest() {
        return SiteRequestDto.builder()
                .name("Warehouse")
                .addressText("Example address")
                .location(Location.builder()
                        .lon(0.0)
                        .lat(0.0)
                        .build())
                .build();
    }

    private static <T> Set<String> violationFields(
            Set<jakarta.validation.ConstraintViolation<T>> violations) {
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }
}

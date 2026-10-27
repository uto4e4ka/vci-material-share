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
    void createRequestRequiresNonBlankTextAndCoordinatesWithinGeographicRanges() {
        SiteRequestDto request = validCreateRequest();
        request.setName(" ");
        request.setAddressText("");
        request.setLongitude(180.1);
        request.setLatitude(-90.1);

        assertEquals(
                Set.of("name", "addressText", "longitude", "latitude"),
                violationFields(validator.validate(request)));
    }

    @Test
    void createRequestAcceptsGeographicRangeBoundaries() {
        SiteRequestDto request = validCreateRequest();
        request.setLongitude(-180.0);
        request.setLatitude(90.0);

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void updateRequestRequiresEveryField() {
        UpdateSiteRequestDto request = new UpdateSiteRequestDto();

        assertEquals(
                Set.of("name", "addressText", "longitude", "latitude"),
                violationFields(validator.validate(request)));
    }

    private static SiteRequestDto validCreateRequest() {
        return SiteRequestDto.builder()
                .name("Warehouse")
                .addressText("Example address")
                .longitude(0.0)
                .latitude(0.0)
                .build();
    }

    private static <T> Set<String> violationFields(
            Set<jakarta.validation.ConstraintViolation<T>> violations) {
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }
}

package com.vci_material_share.vci_material_share.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.service.SiteService;

class SiteControllerTest {
    private SiteService siteService;
    private SiteController siteController;

    @BeforeEach
    void setUp() {
        siteService = mock(SiteService.class);
        siteController = new SiteController(siteService);
    }

    @Test
    void createSiteReturnsResponseMarkedCreated() throws NoSuchMethodException {
        ResponseStatus responseStatus = SiteController.class
                .getMethod("createSite", SiteRequestDto.class, Jwt.class)
                .getAnnotation(ResponseStatus.class);

        assertEquals(HttpStatus.CREATED, responseStatus.value());
    }

    @Test
    void createSitePassesAuthenticatedSubjectToService() {
        SiteRequestDto request = new SiteRequestDto();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.createSite(request, "keycloak-user-id")).thenReturn(expected);

        SiteResponseDto result = siteController.createSite(request, jwt);

        assertEquals(expected, result);
        verify(siteService).createSite(request, "keycloak-user-id");
    }

    @Test
    void allEndpointsReturnUnauthorizedWhenJwtIsMissing() {
        assertUnauthorized(() -> siteController.createSite(new SiteRequestDto(), null));
        assertUnauthorized(() -> siteController.getSiteById(UUID.randomUUID().toString(), null));
        assertUnauthorized(() -> siteController.updateSiteById(
                UUID.randomUUID().toString(), new UpdateSiteRequestDto(), null));
        assertUnauthorized(() -> siteController.deleteSiteById(UUID.randomUUID().toString(), null));

        verifyNoInteractions(siteService);
    }

    @Test
    void allEndpointsReturnUnauthorizedWhenJwtHasNoSubject() {
        Jwt jwt = jwtWithSubject(" ");

        assertUnauthorized(() -> siteController.createSite(new SiteRequestDto(), jwt));
        assertUnauthorized(() -> siteController.getSiteById(UUID.randomUUID().toString(), jwt));
        assertUnauthorized(() -> siteController.updateSiteById(
                UUID.randomUUID().toString(), new UpdateSiteRequestDto(), jwt));
        assertUnauthorized(() -> siteController.deleteSiteById(UUID.randomUUID().toString(), jwt));

        verifyNoInteractions(siteService);
    }

    private static void assertUnauthorized(Runnable request) {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class, request::run);
        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
    }

    private static Jwt jwtWithSubject(String subject) {
        return Jwt.withTokenValue("token")
                .header("alg", "none")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
    }
}

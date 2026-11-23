package com.vci_material_share.vci_material_share.controller;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.SiteService;

class SiteControllerTest {
    private SiteService siteService;
    private SiteController siteController;
    private UserAccessValidator userAccessValidator;

    @BeforeEach
    void setUp() {
        siteService = mock(SiteService.class);
        userAccessValidator = new UserAccessValidator(
                mock(UserRepository.class),
                mock(OrganizationRepository.class),
                mock(OrganizationMemberRepository.class));
        siteController = new SiteController(siteService, userAccessValidator);
    }

    @Test
    void createSiteReturnsResponseMarkedCreated() throws NoSuchMethodException {
        ResponseStatus responseStatus = SiteController.class
                .getMethod("createSite", SiteRequestDto.class, String.class, Jwt.class)
                .getAnnotation(ResponseStatus.class);

        assertEquals(HttpStatus.CREATED, responseStatus.value());
    }

    @Test
    void createSitePassesAuthenticatedSubjectToService() {
        SiteRequestDto request = new SiteRequestDto();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.createSite(request, null, "keycloak-user-id")).thenReturn(expected);

        SiteResponseDto result = siteController.createSite(request, null, jwt);

        assertEquals(expected, result);
        verify(siteService).createSite(request, null, "keycloak-user-id");
    }

    @Test
    void createSitePassesOrganizationContextToService() {
        SiteRequestDto request = new SiteRequestDto();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.createSite(request, "organization-id", "keycloak-user-id")).thenReturn(expected);

        SiteResponseDto result = siteController.createSite(request, "organization-id", jwt);

        assertEquals(expected, result);
        verify(siteService).createSite(request, "organization-id", "keycloak-user-id");
    }

    @Test
    void siteEndpointsAreMappedUnderSitesBasePath() {
        RequestMapping mapping = SiteController.class.getAnnotation(RequestMapping.class);

        assertNotNull(mapping);
        assertArrayEquals(new String[] { "api/v1/sites" }, mapping.value());
    }

    @Test
    void getSiteByIdIsMappedWithIdPathVariable() throws NoSuchMethodException {
        Method method = SiteController.class
                .getMethod("getSiteById", String.class, String.class, Jwt.class);
        GetMapping mapping = method.getAnnotation(GetMapping.class);

        assertNotNull(mapping);
        assertArrayEquals(new String[] { "/{id}" }, mapping.value());
        assertNotNull(method.getParameters()[0].getAnnotation(PathVariable.class));
    }

    @Test
    void updateSiteIsMappedAsPatchWithIdPathVariable() throws NoSuchMethodException {
        Method method = SiteController.class
                .getMethod("updateSiteById", String.class, UpdateSiteRequestDto.class, String.class, Jwt.class);
        PatchMapping mapping = method.getAnnotation(PatchMapping.class);

        assertNotNull(mapping);
        assertArrayEquals(new String[] { "/{id}" }, mapping.value());
        assertNotNull(method.getParameters()[0].getAnnotation(PathVariable.class));
    }

    @Test
    void updateSitePassesPathIdAndContextToService() {
        String siteId = UUID.randomUUID().toString();
        UpdateSiteRequestDto request = new UpdateSiteRequestDto();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.updateSiteById(siteId, request, "organization-id", "keycloak-user-id"))
                .thenReturn(expected);

        SiteResponseDto result = siteController.updateSiteById(siteId, request, "organization-id", jwt);

        assertEquals(expected, result);
        verify(siteService).updateSiteById(siteId, request, "organization-id", "keycloak-user-id");
    }

    @Test
    void deleteSiteIsMappedWithIdPathVariableAndReturnsUpdatedSite() throws NoSuchMethodException {
        Method method = SiteController.class
                .getMethod("deleteSiteById", String.class, String.class, Jwt.class);
        DeleteMapping mapping = method.getAnnotation(DeleteMapping.class);

        assertNotNull(mapping);
        assertArrayEquals(new String[] { "/{id}" }, mapping.value());
        assertNotNull(method.getParameters()[0].getAnnotation(PathVariable.class));
        assertEquals(SiteResponseDto.class, method.getReturnType());

        String siteId = UUID.randomUUID().toString();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.deleteSiteById(siteId, null, "keycloak-user-id")).thenReturn(expected);

        SiteResponseDto result = siteController.deleteSiteById(siteId, null, jwt);

        assertEquals(expected, result);
        verify(siteService).deleteSiteById(siteId, null, "keycloak-user-id");
    }

    @Test
    void activateSiteIsMappedAsPostWithIdPathVariable() throws NoSuchMethodException {
        Method method = SiteController.class
                .getMethod("activateSiteById", String.class, String.class, Jwt.class);
        PostMapping mapping = method.getAnnotation(PostMapping.class);

        assertNotNull(mapping);
        assertArrayEquals(new String[] { "/{id}/activate" }, mapping.value());
        assertNotNull(method.getParameters()[0].getAnnotation(PathVariable.class));

        String siteId = UUID.randomUUID().toString();
        Jwt jwt = jwtWithSubject("keycloak-user-id");
        SiteResponseDto expected = new SiteResponseDto();
        when(siteService.activateSiteById(siteId, null, "keycloak-user-id")).thenReturn(expected);

        SiteResponseDto result = siteController.activateSiteById(siteId, null, jwt);

        assertEquals(expected, result);
        verify(siteService).activateSiteById(siteId, null, "keycloak-user-id");
    }

    @Test
    void allEndpointsReturnUnauthorizedWhenJwtIsMissing() {
        assertUnauthorized(() -> siteController.createSite(new SiteRequestDto(), null, null));
        assertUnauthorized(() -> siteController.getSiteById(UUID.randomUUID().toString(), null, null));
        assertUnauthorized(() -> siteController.updateSiteById(
                UUID.randomUUID().toString(), new UpdateSiteRequestDto(), null, null));
        assertUnauthorized(() -> siteController.deleteSiteById(UUID.randomUUID().toString(), null, null));
        assertUnauthorized(() -> siteController.activateSiteById(UUID.randomUUID().toString(), null, null));

        verifyNoInteractions(siteService);
    }

    @Test
    void allEndpointsReturnUnauthorizedWhenJwtHasNoSubject() {
        Jwt jwt = jwtWithSubject(" ");

        assertUnauthorized(() -> siteController.createSite(new SiteRequestDto(), null, jwt));
        assertUnauthorized(() -> siteController.getSiteById(UUID.randomUUID().toString(), null, jwt));
        assertUnauthorized(() -> siteController.updateSiteById(
                UUID.randomUUID().toString(), new UpdateSiteRequestDto(), null, jwt));
        assertUnauthorized(() -> siteController.deleteSiteById(UUID.randomUUID().toString(), null, jwt));
        assertUnauthorized(() -> siteController.activateSiteById(UUID.randomUUID().toString(), null, jwt));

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

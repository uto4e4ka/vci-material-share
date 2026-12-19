package com.vci_material_share.vci_material_share.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.dto.request.RequestItemPatchDto;
import com.vci_material_share.vci_material_share.dto.request.RequestRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.RequestService;

class RequestControllerTest {

    private static final String KEYCLOAK_ID = UUID.randomUUID().toString();
    private static final String ORGANIZATION_ID = UUID.randomUUID().toString();

    private RequestService requestService;
    private RequestController requestController;

    @BeforeEach
    void setUp() {
        requestService = mock(RequestService.class);
        UserAccessValidator userAccessValidator = new UserAccessValidator(
                mock(UserRepository.class),
                mock(OrganizationRepository.class),
                mock(OrganizationMemberRepository.class));
        requestController = new RequestController(userAccessValidator, requestService);
    }

    @Test
    void createRequestIsMappedAsPostWithCreatedStatus() throws NoSuchMethodException {
        Method method = RequestController.class.getMethod(
                "publicRequest", Jwt.class, RequestRequestDto.class, String.class);

        PostMapping postMapping = method.getAnnotation(PostMapping.class);
        assertNotNull(postMapping);
        assertEquals(0, postMapping.value().length);

        ResponseStatus responseStatus = method.getAnnotation(ResponseStatus.class);
        assertNotNull(responseStatus);
        assertEquals(HttpStatus.CREATED, responseStatus.value());
    }

    @Test
    void createRequestReturnsUnauthorizedWhenJwtIsMissing() {
        assertUnauthorized(null);
    }

    @Test
    void createRequestReturnsUnauthorizedWhenJwtHasNoSubject() {
        assertUnauthorized(jwtWithSubject(" "));
    }

    @Test
    void createRequestPassesJwtSubjectAndOrganizationContextToService() {
        Jwt jwt = jwtWithSubject(KEYCLOAK_ID);
        RequestRequestDto request = new RequestRequestDto();
        RequestResponseDto expected = new RequestResponseDto();
        when(requestService.publicRequest(request, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);

        RequestResponseDto result = requestController.publicRequest(jwt, request, ORGANIZATION_ID);

        assertSame(expected, result);
        verify(requestService).publicRequest(request, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void patchRequestIsMappedAsPatchWithId() throws NoSuchMethodException {
        Method method = RequestController.class.getMethod(
                "patchRequest", String.class, List.class, Jwt.class, String.class);

        PatchMapping patchMapping = method.getAnnotation(PatchMapping.class);
        assertNotNull(patchMapping);
        assertEquals(1, patchMapping.value().length);
        assertEquals("/{id}", patchMapping.value()[0]);
    }

    @Test
    void cancelRequestIsMappedAsPostWithCancelPath() throws NoSuchMethodException {
        Method method = RequestController.class.getMethod(
                "cancelRequest", String.class, Jwt.class, String.class);

        PostMapping postMapping = method.getAnnotation(PostMapping.class);
        assertNotNull(postMapping);
        assertEquals(1, postMapping.value().length);
        assertEquals("/{id}/cancel", postMapping.value()[0]);
    }

    @Test
    void patchRequestPassesJwtSubjectAndOrganizationContextToService() {
        String requestId = UUID.randomUUID().toString();
        Jwt jwt = jwtWithSubject(KEYCLOAK_ID);
        List<RequestItemPatchDto> patch = List.of(new RequestItemPatchDto());
        RequestResponseDto expected = new RequestResponseDto();
        when(requestService.patchRequest(requestId, patch, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);

        RequestResponseDto result = requestController.patchRequest(
                requestId, patch, jwt, ORGANIZATION_ID);

        assertSame(expected, result);
        verify(requestService).patchRequest(requestId, patch, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void cancelRequestPassesJwtSubjectAndOrganizationContextToService() {
        String requestId = UUID.randomUUID().toString();
        Jwt jwt = jwtWithSubject(KEYCLOAK_ID);
        RequestResponseDto expected = new RequestResponseDto();
        when(requestService.cancelRequest(requestId, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);

        RequestResponseDto result = requestController.cancelRequest(
                requestId, jwt, ORGANIZATION_ID);

        assertSame(expected, result);
        verify(requestService).cancelRequest(requestId, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void patchRequestReturnsUnauthorizedWhenJwtIsMissing() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> requestController.patchRequest(
                        UUID.randomUUID().toString(), List.of(), null, null));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(requestService);
    }

    @Test
    void cancelRequestReturnsUnauthorizedWhenJwtIsMissing() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> requestController.cancelRequest(
                        UUID.randomUUID().toString(), null, null));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(requestService);
    }

    private void assertUnauthorized(Jwt jwt) {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> requestController.publicRequest(jwt, new RequestRequestDto(), null));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(requestService);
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

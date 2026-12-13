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
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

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

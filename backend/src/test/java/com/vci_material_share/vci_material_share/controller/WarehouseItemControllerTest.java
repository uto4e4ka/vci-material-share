package com.vci_material_share.vci_material_share.controller;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vci_material_share.vci_material_share.common.GlobalExceptionHandler;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehouseItemService;

import jakarta.validation.Valid;

class WarehouseItemControllerTest {

    private static final String BASE_PATH = "/api/v1/warehouse/items";
    private static final String KEYCLOAK_ID = UUID.randomUUID().toString();
    private static final String ORGANIZATION_ID = UUID.randomUUID().toString();
    private static final String ITEM_ID = UUID.randomUUID().toString();
    private static final String PHOTO_URL =
            "http://minio.local/vci-material-share/products/user/1/photo.jpg";

    private final ObjectMapper objectMapper = new ObjectMapper();

    private WarehouseItemService warehouseItemService;
    private WarehouseItemController warehouseItemController;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        warehouseItemService = mock(WarehouseItemService.class);
        UserAccessValidator userAccessValidator = new UserAccessValidator(
                mock(UserRepository.class),
                mock(OrganizationRepository.class),
                mock(OrganizationMemberRepository.class));
        warehouseItemController = new WarehouseItemController(warehouseItemService, userAccessValidator);

        mockMvc = MockMvcBuilders
                .standaloneSetup(warehouseItemController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    // --- mapping -------------------------------------------------------------

    @Test
    void createWarehouseItemIsMappedAsPostOnWarehouseItemsResource() throws NoSuchMethodException {
        RequestMapping classMapping = WarehouseItemController.class.getAnnotation(RequestMapping.class);
        assertNotNull(classMapping);
        assertArrayEquals(new String[] { "api/v1/warehouse/items" }, classMapping.value());

        Method method = createWarehouseItemMethod();
        PostMapping postMapping = method.getAnnotation(PostMapping.class);

        assertNotNull(postMapping);
        assertEquals(0, postMapping.value().length);
        assertEquals(WarehouseItemResponseDto.class, method.getReturnType());

        ResponseStatus responseStatus = method.getAnnotation(ResponseStatus.class);
        assertNotNull(responseStatus);
        assertEquals(HttpStatus.CREATED, responseStatus.value());
    }

    @Test
    void organizationHeaderIsOptionalAndBodyIsValidated() throws NoSuchMethodException {
        Method method = createWarehouseItemMethod();

        RequestHeader header = method.getParameters()[0].getAnnotation(RequestHeader.class);
        assertNotNull(header);
        assertEquals(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, header.value());
        assertFalse(header.required());

        assertNotNull(method.getParameters()[1].getAnnotation(AuthenticationPrincipal.class));
        assertNotNull(method.getParameters()[2].getAnnotation(RequestBody.class));
        assertNotNull(method.getParameters()[2].getAnnotation(Valid.class));
    }

    // --- delegation ----------------------------------------------------------

    @Test
    void passesAuthenticatedSubjectAndOrganizationHeaderToService() {
        WarehouseItemRequestDto request = validRequest();
        WarehouseItemResponseDto expected = new WarehouseItemResponseDto();
        when(warehouseItemService.createNewWarehouseItem(request, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);

        WarehouseItemResponseDto result = warehouseItemController.createWarehouseItem(
                ORGANIZATION_ID, jwtWithSubject(KEYCLOAK_ID), request);

        assertSame(expected, result);
        verify(warehouseItemService).createNewWarehouseItem(request, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void passesNullOrganizationWhenHeaderIsMissing() {
        WarehouseItemRequestDto request = validRequest();
        WarehouseItemResponseDto expected = new WarehouseItemResponseDto();
        when(warehouseItemService.createNewWarehouseItem(request, KEYCLOAK_ID, null))
                .thenReturn(expected);

        WarehouseItemResponseDto result = warehouseItemController.createWarehouseItem(
                null, jwtWithSubject(KEYCLOAK_ID), request);

        assertSame(expected, result);
        verify(warehouseItemService).createNewWarehouseItem(request, KEYCLOAK_ID, null);
    }

    @Test
    void rejectsMissingJwtWithoutCallingService() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> warehouseItemController.createWarehouseItem(
                        ORGANIZATION_ID, null, validRequest()));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void rejectsJwtWithoutSubjectWithoutCallingService() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> warehouseItemController.createWarehouseItem(
                        ORGANIZATION_ID, jwtWithSubject(" "), validRequest()));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(warehouseItemService);
    }

    // --- request body validation through MVC ---------------------------------

    @Test
    void blankRequestBodyReturnsValidationErrors() throws Exception {
        mockMvc.perform(post(BASE_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.categoryId").exists())
                .andExpect(jsonPath("$.fields.title").exists())
                .andExpect(jsonPath("$.fields.condition").exists())
                .andExpect(jsonPath("$.fields.quantity").exists())
                .andExpect(jsonPath("$.fields.unit").exists())
                .andExpect(jsonPath("$.fields.siteId").exists())
                .andExpect(jsonPath("$.fields.photos").exists());

        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void requestWithoutPhotosReturnsValidationError() throws Exception {
        WarehouseItemRequestDto request = validRequest();
        request.setPhotos(null);

        mockMvc.perform(post(BASE_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.photos").exists());

        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void requestWithNegativePhotoSortOrderReturnsValidationError() throws Exception {
        WarehouseItemRequestDto request = validRequest();
        request.setPhotos(List.of(WarehouseItemPhotoRequestDto.builder()
                .url(PHOTO_URL)
                .sortOrder((short) -1)
                .build()));

        mockMvc.perform(post(BASE_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields['photos[0].sortOrder']").exists());

        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void validRequestIsDelegatedAndReturnedAsJson() throws Exception {
        WarehouseItemResponseDto response = WarehouseItemResponseDto.builder()
                .id(ITEM_ID)
                .title("Цемент")
                .uiStatus("free")
                .uiStatusLabel("свободна")
                .build();
        when(warehouseItemService.createNewWarehouseItem(
                any(WarehouseItemRequestDto.class), eq(KEYCLOAK_ID), isNull()))
                .thenReturn(response);
        SecurityContextHolder.getContext()
                .setAuthentication(new TestingAuthenticationToken(jwtWithSubject(KEYCLOAK_ID), null));

        mockMvc.perform(post(BASE_PATH)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(ITEM_ID))
                .andExpect(jsonPath("$.title").value("Цемент"))
                .andExpect(jsonPath("$.ui_status").value("free"))
                .andExpect(jsonPath("$.ui_status_label").value("свободна"));

        ArgumentCaptor<WarehouseItemRequestDto> captor =
                ArgumentCaptor.forClass(WarehouseItemRequestDto.class);
        verify(warehouseItemService).createNewWarehouseItem(captor.capture(), eq(KEYCLOAK_ID), isNull());
        WarehouseItemRequestDto delegated = captor.getValue();
        assertEquals("Цемент", delegated.getTitle());
        assertEquals(100, delegated.getLengthCm());
        assertEquals(1, delegated.getPhotos().size());
        assertEquals(PHOTO_URL, delegated.getPhotos().get(0).getUrl());
        assertEquals((short) 0, delegated.getPhotos().get(0).getSortOrder());
    }

    // --- fixtures ------------------------------------------------------------

    private static Method createWarehouseItemMethod() throws NoSuchMethodException {
        return WarehouseItemController.class.getMethod(
                "createWarehouseItem", String.class, Jwt.class, WarehouseItemRequestDto.class);
    }

    private static Jwt jwtWithSubject(String subject) {
        return Jwt.withTokenValue("token")
                .header("alg", "none")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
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
                        .url(PHOTO_URL)
                        .sortOrder((short) 0)
                        .build()))
                .build();
    }
}

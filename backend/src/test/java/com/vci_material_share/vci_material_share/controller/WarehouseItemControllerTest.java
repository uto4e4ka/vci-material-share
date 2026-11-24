package com.vci_material_share.vci_material_share.controller;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vci_material_share.vci_material_share.common.GlobalExceptionHandler;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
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
    private UserAccessValidator userAccessValidator;
    private WarehouseItemController warehouseItemController;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        warehouseItemService = mock(WarehouseItemService.class);
        userAccessValidator = mock(UserAccessValidator.class);
        warehouseItemController = new WarehouseItemController(warehouseItemService, userAccessValidator);
        when(userAccessValidator.requireKeycloakId(any(Jwt.class))).thenReturn(KEYCLOAK_ID);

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
    void mapsCreateWarehouseItemAsPostOnWarehouseItemsResource() {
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
    void mapsReadEndpointsToWarehouseItemsResource() {
        Method getOne = declaredMethod("GetSingleWarehouseItem", String.class, String.class, Jwt.class);
        GetMapping getOneMapping = getOne.getAnnotation(GetMapping.class);
        assertNotNull(getOneMapping);
        assertArrayEquals(new String[] { "/{id}" }, getOneMapping.value());
        assertEquals(WarehouseItemResponseDto.class, getOne.getReturnType());

        Method getAll = declaredMethod("GetWarehouseItems", String.class, Jwt.class);
        GetMapping getAllMapping = getAll.getAnnotation(GetMapping.class);
        assertNotNull(getAllMapping);
        assertEquals(0, getAllMapping.value().length);
        assertEquals(List.class, getAll.getReturnType());
    }

    @Test
    void mapsUpdateAndDeleteEndpointsToWarehouseItemsResource() {
        Method update = declaredMethod("updateWarehouseItem", String.class, String.class,
                Jwt.class, WarehouseItemUpdateRequestDto.class);
        PatchMapping patchMapping = update.getAnnotation(PatchMapping.class);
        assertNotNull(patchMapping);
        assertArrayEquals(new String[] { "/{id}" }, patchMapping.value());
        assertEquals(WarehouseItemResponseDto.class, update.getReturnType());

        Method softDelete = declaredMethod("softDelete", String.class, String.class, Jwt.class);
        DeleteMapping deleteMapping = softDelete.getAnnotation(DeleteMapping.class);
        assertNotNull(deleteMapping);
        assertArrayEquals(new String[] { "/{id}" }, deleteMapping.value());
        assertEquals(WarehouseItemResponseDto.class, softDelete.getReturnType());
    }

    @Test
    void everyEndpointAcceptsOptionalOrganizationHeaderAndAuthenticatedJwt() {
        Method getOne = declaredMethod("GetSingleWarehouseItem", String.class, String.class, Jwt.class);
        assertOptionalOrganizationHeader(getOne, 1);
        assertAuthenticationPrincipal(getOne, 2);

        Method getAll = declaredMethod("GetWarehouseItems", String.class, Jwt.class);
        assertOptionalOrganizationHeader(getAll, 0);
        assertAuthenticationPrincipal(getAll, 1);

        Method create = createWarehouseItemMethod();
        assertOptionalOrganizationHeader(create, 0);
        assertAuthenticationPrincipal(create, 1);
        assertNotNull(create.getParameters()[2].getAnnotation(RequestBody.class));
        assertNotNull(create.getParameters()[2].getAnnotation(Valid.class));

        Method update = declaredMethod("updateWarehouseItem", String.class, String.class,
                Jwt.class, WarehouseItemUpdateRequestDto.class);
        assertOptionalOrganizationHeader(update, 1);
        assertAuthenticationPrincipal(update, 2);
        assertNotNull(update.getParameters()[3].getAnnotation(RequestBody.class));
        assertNotNull(update.getParameters()[3].getAnnotation(Valid.class));

        Method softDelete = declaredMethod("softDelete", String.class, String.class, Jwt.class);
        assertOptionalOrganizationHeader(softDelete, 1);
        assertAuthenticationPrincipal(softDelete, 2);
    }

    // --- GET /{id} -----------------------------------------------------------

    @Test
    void getSingleWarehouseItemDelegatesAndReturnsJson() throws Exception {
        WarehouseItemResponseDto expected = response(ITEM_ID, "Цемент");
        when(warehouseItemService.getSingleWarehouseItem(ITEM_ID, null, KEYCLOAK_ID))
                .thenReturn(expected);
        authenticateRequest();

        mockMvc.perform(get(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ITEM_ID))
                .andExpect(jsonPath("$.title").value("Цемент"))
                .andExpect(jsonPath("$.ui_status").value("free"))
                .andExpect(jsonPath("$.ui_status_label").value("свободна"));

        verify(warehouseItemService).getSingleWarehouseItem(ITEM_ID, null, KEYCLOAK_ID);
        ArgumentCaptor<Jwt> jwtCaptor = ArgumentCaptor.forClass(Jwt.class);
        verify(userAccessValidator).requireKeycloakId(jwtCaptor.capture());
        assertEquals(KEYCLOAK_ID, jwtCaptor.getValue().getSubject());
    }

    @Test
    void getSingleWarehouseItemPassesOrganizationHeader() throws Exception {
        WarehouseItemResponseDto expected = response(ITEM_ID, "Цемент");
        when(warehouseItemService.getSingleWarehouseItem(ITEM_ID, ORGANIZATION_ID, KEYCLOAK_ID))
                .thenReturn(expected);
        authenticateRequest();

        mockMvc.perform(get(BASE_PATH + "/" + ITEM_ID)
                .header(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, ORGANIZATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ITEM_ID));

        verify(warehouseItemService).getSingleWarehouseItem(ITEM_ID, ORGANIZATION_ID, KEYCLOAK_ID);
    }

    @Test
    void getSingleWarehouseItemReturnsNotFoundFromService() throws Exception {
        when(warehouseItemService.getSingleWarehouseItem(ITEM_ID, null, KEYCLOAK_ID))
                .thenThrow(new NotFoundException("Позиция склада не найдена"));
        authenticateRequest();

        mockMvc.perform(get(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Позиция склада не найдена"));
    }

    @Test
    void getSingleWarehouseItemRejectsMissingJwtWithoutCallingService() throws Exception {
        stubMissingJwt();

        mockMvc.perform(get(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(warehouseItemService);
    }

    // --- GET -----------------------------------------------------------------

    @Test
    void getWarehouseItemsDelegatesAndReturnsList() throws Exception {
        WarehouseItemResponseDto first = response(ITEM_ID, "Цемент");
        WarehouseItemResponseDto second = response(UUID.randomUUID().toString(), "Кирпич");
        when(warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID))
                .thenReturn(List.of(first, second));
        authenticateRequest();

        mockMvc.perform(get(BASE_PATH))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(ITEM_ID))
                .andExpect(jsonPath("$[0].title").value("Цемент"))
                .andExpect(jsonPath("$[1].title").value("Кирпич"));

        verify(warehouseItemService).getWarehouseItems(null, KEYCLOAK_ID);
    }

    @Test
    void getWarehouseItemsPassesOrganizationHeader() throws Exception {
        when(warehouseItemService.getWarehouseItems(ORGANIZATION_ID, KEYCLOAK_ID))
                .thenReturn(List.of());
        authenticateRequest();

        mockMvc.perform(get(BASE_PATH)
                .header(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, ORGANIZATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(warehouseItemService).getWarehouseItems(ORGANIZATION_ID, KEYCLOAK_ID);
    }

    // --- POST ----------------------------------------------------------------

    @Test
    void passesAuthenticatedSubjectAndOrganizationHeaderToCreate() {
        WarehouseItemRequestDto request = validRequest();
        WarehouseItemResponseDto expected = response(ITEM_ID, "Цемент");
        when(warehouseItemService.createNewWarehouseItem(request, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);

        WarehouseItemResponseDto result = warehouseItemController.createWarehouseItem(
                ORGANIZATION_ID, jwtWithSubject(KEYCLOAK_ID), request);

        assertSame(expected, result);
        verify(warehouseItemService).createNewWarehouseItem(request, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void passesNullOrganizationWhenHeaderIsMissingOnCreate() {
        WarehouseItemRequestDto request = validRequest();
        WarehouseItemResponseDto expected = response(ITEM_ID, "Цемент");
        when(warehouseItemService.createNewWarehouseItem(request, KEYCLOAK_ID, null))
                .thenReturn(expected);

        WarehouseItemResponseDto result = warehouseItemController.createWarehouseItem(
                null, jwtWithSubject(KEYCLOAK_ID), request);

        assertSame(expected, result);
        verify(warehouseItemService).createNewWarehouseItem(request, KEYCLOAK_ID, null);
    }

    @Test
    void createRejectsMissingJwtWithoutCallingService() {
        stubMissingJwt();

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> warehouseItemController.createWarehouseItem(
                        ORGANIZATION_ID, null, validRequest()));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void blankCreateRequestBodyReturnsValidationErrors() throws Exception {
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
    void createRequestWithoutPhotosReturnsValidationError() throws Exception {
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
    void createRequestWithNegativePhotoSortOrderReturnsValidationError() throws Exception {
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
    void validCreateRequestIsDelegatedAndReturnedAsJson() throws Exception {
        WarehouseItemResponseDto expected = response(ITEM_ID, "Цемент");
        when(warehouseItemService.createNewWarehouseItem(
                any(WarehouseItemRequestDto.class), eq(KEYCLOAK_ID), isNull()))
                .thenReturn(expected);
        authenticateRequest();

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

    // --- PATCH ---------------------------------------------------------------

    @Test
    void updateWarehouseItemDelegatesAndReturnsJson() throws Exception {
        WarehouseItemResponseDto expected = response(ITEM_ID, "Кирпич");
        when(warehouseItemService.updateWarehouseItem(
                any(WarehouseItemUpdateRequestDto.class), eq(KEYCLOAK_ID),
                eq(ORGANIZATION_ID), eq(ITEM_ID)))
                .thenReturn(expected);
        authenticateRequest();

        mockMvc.perform(patch(BASE_PATH + "/" + ITEM_ID)
                .header(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, ORGANIZATION_ID)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "category_id": 8,
                          "title": "Кирпич",
                          "description": null,
                          "quantity": 5.00,
                          "length_cm": 200,
                          "storage_conditions": "Навес",
                          "photos": [
                            {"url": "http://minio.local/vci-material-share/products/user/1/photo.jpg",
                             "sort_order": 0}
                          ]
                        }
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ITEM_ID))
                .andExpect(jsonPath("$.title").value("Кирпич"));

        ArgumentCaptor<WarehouseItemUpdateRequestDto> captor =
                ArgumentCaptor.forClass(WarehouseItemUpdateRequestDto.class);
        verify(warehouseItemService).updateWarehouseItem(
                captor.capture(), eq(KEYCLOAK_ID), eq(ORGANIZATION_ID), eq(ITEM_ID));
        WarehouseItemUpdateRequestDto delegated = captor.getValue();
        assertEquals(8, delegated.getCategoryId());
        assertEquals("Кирпич", delegated.getTitle());
        assertEquals(new BigDecimal("5.00"), delegated.getQuantity());
        assertEquals(200, delegated.getLengthCm());
        assertEquals("Навес", delegated.getStorageConditions());
        assertEquals(1, delegated.getPhotos().size());
        assertEquals(PHOTO_URL, delegated.getPhotos().get(0).getUrl());
        assertTrue(delegated.isDescriptionPresent());
        assertTrue(delegated.isStorageConditionsPresent());
    }

    @Test
    void updateRequestWithNegativeLengthReturnsValidationError() throws Exception {
        mockMvc.perform(patch(BASE_PATH + "/" + ITEM_ID)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"length_cm\": -1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.lengthCm").exists());

        verifyNoInteractions(warehouseItemService);
    }

    @Test
    void updateReturnsConflictFromService() throws Exception {
        when(warehouseItemService.updateWarehouseItem(
                any(WarehouseItemUpdateRequestDto.class), eq(KEYCLOAK_ID), isNull(), eq(ITEM_ID)))
                .thenThrow(new ConflictException("Нельзя изменить: по позиции есть активные сделки"));
        authenticateRequest();

        mockMvc.perform(patch(BASE_PATH + "/" + ITEM_ID)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("CONFLICT"))
                .andExpect(jsonPath("$.message")
                        .value("Нельзя изменить: по позиции есть активные сделки"));
    }

    @Test
    void updateRejectsMissingJwtWithoutCallingService() throws Exception {
        stubMissingJwt();

        mockMvc.perform(patch(BASE_PATH + "/" + ITEM_ID)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(warehouseItemService);
    }

    // --- DELETE --------------------------------------------------------------

    @Test
    void softDeleteDelegatesAndReturnsDeletedItem() throws Exception {
        WarehouseItemResponseDto expected = deletedResponse(ITEM_ID);
        when(warehouseItemService.softDelete(ITEM_ID, KEYCLOAK_ID, null)).thenReturn(expected);
        authenticateRequest();

        mockMvc.perform(delete(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ITEM_ID))
                .andExpect(jsonPath("$.deleted_at").value("2026-01-03T12:00:00Z"))
                .andExpect(jsonPath("$.can_edit").value(false))
                .andExpect(jsonPath("$.can_delete").value(false));

        verify(warehouseItemService).softDelete(ITEM_ID, KEYCLOAK_ID, null);
    }

    @Test
    void softDeletePassesOrganizationHeader() throws Exception {
        WarehouseItemResponseDto expected = deletedResponse(ITEM_ID);
        when(warehouseItemService.softDelete(ITEM_ID, KEYCLOAK_ID, ORGANIZATION_ID))
                .thenReturn(expected);
        authenticateRequest();

        mockMvc.perform(delete(BASE_PATH + "/" + ITEM_ID)
                .header(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, ORGANIZATION_ID))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ITEM_ID));

        verify(warehouseItemService).softDelete(ITEM_ID, KEYCLOAK_ID, ORGANIZATION_ID);
    }

    @Test
    void softDeleteReturnsConflictFromService() throws Exception {
        when(warehouseItemService.softDelete(ITEM_ID, KEYCLOAK_ID, null))
                .thenThrow(new ConflictException("Сначала снимите лот или заявку на вывоз"));
        authenticateRequest();

        mockMvc.perform(delete(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("CONFLICT"))
                .andExpect(jsonPath("$.message")
                        .value("Сначала снимите лот или заявку на вывоз"));
    }

    @Test
    void softDeleteRejectsMissingJwtWithoutCallingService() throws Exception {
        stubMissingJwt();

        mockMvc.perform(delete(BASE_PATH + "/" + ITEM_ID))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(warehouseItemService);
    }

    // --- fixtures ------------------------------------------------------------

    private void stubMissingJwt() {
        when(userAccessValidator.requireKeycloakId(isNull()))
                .thenThrow(new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Отсутствует токен"));
    }

    private void authenticateRequest() {
        SecurityContextHolder.getContext()
                .setAuthentication(new TestingAuthenticationToken(jwtWithSubject(KEYCLOAK_ID), null));
    }

    private static void assertOptionalOrganizationHeader(Method method, int parameterIndex) {
        RequestHeader header = method.getParameters()[parameterIndex].getAnnotation(RequestHeader.class);
        assertNotNull(header);
        assertEquals(WarehouseItemController.ORGANIZATION_CONTEXT_HEADER, header.value());
        assertFalse(header.required());
    }

    private static void assertAuthenticationPrincipal(Method method, int parameterIndex) {
        assertNotNull(method.getParameters()[parameterIndex].getAnnotation(AuthenticationPrincipal.class));
    }

    private static Method createWarehouseItemMethod() {
        return declaredMethod("createWarehouseItem", String.class, Jwt.class,
                WarehouseItemRequestDto.class);
    }

    private static Method declaredMethod(String name, Class<?>... parameterTypes) {
        try {
            return WarehouseItemController.class.getDeclaredMethod(name, parameterTypes);
        } catch (NoSuchMethodException e) {
            throw new AssertionError(e);
        }
    }

    private static Jwt jwtWithSubject(String subject) {
        return Jwt.withTokenValue("token")
                .header("alg", "none")
                .subject(subject)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(60))
                .build();
    }

    private static WarehouseItemResponseDto response(String id, String title) {
        return WarehouseItemResponseDto.builder()
                .id(id)
                .title(title)
                .uiStatus("free")
                .uiStatusLabel("свободна")
                .canEdit(true)
                .canDelete(true)
                .build();
    }

    private static WarehouseItemResponseDto deletedResponse(String id) {
        return WarehouseItemResponseDto.builder()
                .id(id)
                .title("Цемент")
                .deletedAt("2026-01-03T12:00:00Z")
                .uiStatus("free")
                .uiStatusLabel("свободна")
                .canEdit(false)
                .canDelete(false)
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

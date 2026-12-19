package com.vci_material_share.vci_material_share.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.Deal;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.request.RequestItemPatchDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.mapper.RequestMapper;
import com.vci_material_share.vci_material_share.repository.DealRepository;
import com.vci_material_share.vci_material_share.repository.RequestItemRepository;
import com.vci_material_share.vci_material_share.repository.RequestRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

/**
 * Юнит-тесты PATCH и cancel продажи (ло́та и заявки на вывоз).
 *
 * <p>Ожидания — «Заявка на вывоз» J3, BR-V12/BR-V13/BR-V17, §6.2,
 * «Заявка на вывоз» [BE] §3–§4 и «Лоты» J2/J3, BR-12/BR-15/BR-16.</p>
 */
@ExtendWith(MockitoExtension.class)
class RequestServicePatchCancelTest {

    private static final String KEYCLOAK_ID = UUID.randomUUID().toString();
    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID OTHER_USER_ID = UUID.randomUUID();
    private static final UUID REQUEST_ID = UUID.randomUUID();
    private static final UUID ITEM_ID = UUID.randomUUID();
    private static final UUID WAREHOUSE_ITEM_ID = UUID.randomUUID();
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final OffsetDateTime CREATED_AT =
            OffsetDateTime.of(2026, 1, 1, 10, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime UPDATED_AT =
            OffsetDateTime.of(2026, 1, 2, 10, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime DEADLINE_AT =
            OffsetDateTime.of(2027, 1, 10, 18, 0, 0, 0, ZoneOffset.UTC);

    private static final String PATCH_DATES_MESSAGE =
            "Срок и даты после публикации изменить нельзя";
    private static final String FORBIDDEN_FIELD_MESSAGE = "Это поле изменить нельзя";
    private static final String REMOVAL_UNAVAILABLE_MESSAGE = "Заявка недоступна";
    private static final String REMOVAL_HAS_DEALS_MESSAGE =
            "Нельзя изменить: по заявке есть сделки";
    private static final String REMOVAL_HAS_ACTIVE_DEALS_MESSAGE =
            "Нельзя снять: по заявке есть активные сделки";
    private static final String PRICE_MESSAGE = "Укажите цену больше нуля";
    private static final String MIN_QUANTITY_MESSAGE =
            "Минимальная партия должна быть больше нуля и не больше остатка";
    private static final List<DealStatus> ACTIVE_DEAL_STATUSES = List.of(
            DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    @Mock
    private UserAccessValidator userAccessValidator;
    @Mock
    private RequestRepository requestRepository;
    @Mock
    private RequestItemRepository requestItemRepository;
    @Mock
    private DealRepository dealRepository;
    @Mock
    private WarehouseItemRepository warehouseItemRepository;

    private RequestService requestService;

    @BeforeEach
    void setUp() {
        requestService = new RequestService(
                userAccessValidator,
                requestRepository,
                requestItemRepository,
                dealRepository,
                new RequestMapper(),
                warehouseItemRepository);
    }

    // --- PATCH: успешная правка --------------------------------------------

    @Test
    void patchActiveRemovalWithoutDealsUpdatesPriceAndMinQuantity() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        RequestItem item = requestItem(removal, user, "10");
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);
        when(requestItemRepository.findByRequest_Id(REQUEST_ID)).thenReturn(List.of(item));
        stubConfirmedQuantities();
        stubActiveDealsPresence(false);

        RequestResponseDto response = requestService.patchRequest(
                REQUEST_ID.toString(),
                List.of(patch(ITEM_ID, "350.25", "5")),
                KEYCLOAK_ID, null);

        assertEquals(new BigDecimal("350.25"), item.getPricePerUnit());
        assertEquals(new BigDecimal("5"), item.getMinQuantity());
        assertEquals(RequestStatus.ACTIVE, response.getStatus());
        assertEquals(SaleType.REMOVAL, response.getSaleType());
        assertFalse(response.getHasDeals());
        assertFalse(response.getHasActiveDeals());
        assertEquals(new BigDecimal("350.25"), response.getItems().get(0).getPricePerUnit());
        assertEquals(new BigDecimal("5"), response.getItems().get(0).getMinQuantity());
        verify(requestItemRepository).saveAll(anyCollection());
        verify(requestRepository).saveAndFlush(removal);
        assertNotNull(removal.getUpdatedAt());
    }

    @Test
    void patchDoesNotChangePriceOfExistingDeals() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        RequestItem item = requestItem(removal, user, "10");
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);
        when(requestItemRepository.findByRequest_Id(REQUEST_ID)).thenReturn(List.of(item));
        stubConfirmedQuantities();
        stubActiveDealsPresence(false);

        requestService.patchRequest(REQUEST_ID.toString(),
                List.of(patch(ITEM_ID, "500.00", "2")), KEYCLOAK_ID, null);

        // Сделки не обновляются и не удаляются: цена фиксируется в самой сделке.
        verify(dealRepository, never()).save(any());
        verify(dealRepository, never()).saveAndFlush(any());
        verify(dealRepository, never()).delete(any(Deal.class));
        verify(dealRepository, never()).deleteById(any(UUID.class));
    }

    // --- PATCH: запрет дат --------------------------------------------------

    @Test
    void patchRejectsDeadlineAtWithDocumentedMessage() {
        assertPatchDateRejected(RequestItemPatchDto.builder()
                .id(ITEM_ID)
                .pricePerUnit(new BigDecimal("100.00"))
                .deadlineAt("2026-12-05T18:00:00+03:00")
                .build());
    }

    @Test
    void patchRejectsDesiredDateWithDocumentedMessage() {
        assertPatchDateRejected(RequestItemPatchDto.builder()
                .id(ITEM_ID)
                .pricePerUnit(new BigDecimal("100.00"))
                .desiredDate("2026-12-01")
                .build());
    }

    @Test
    void patchRejectsDesiredTimeWithDocumentedMessage() {
        assertPatchDateRejected(RequestItemPatchDto.builder()
                .id(ITEM_ID)
                .pricePerUnit(new BigDecimal("100.00"))
                .desiredTime("10:00")
                .build());
    }

    @Test
    void patchRejectsExplicitNullDateFieldAsPresent() {
        RequestItemPatchDto patch = RequestItemPatchDto.builder()
                .id(ITEM_ID)
                .pricePerUnit(new BigDecimal("100.00"))
                .build();
        patch.setDeadlineAt(null);
        assertPatchDateRejected(patch);
    }

    private void assertPatchDateRejected(RequestItemPatchDto patch) {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(), List.of(patch), KEYCLOAK_ID, null));

        assertEquals(PATCH_DATES_MESSAGE, error.getMessage());
        verifyNoInteractions(requestItemRepository);
    }

    // --- PATCH: запрещённые поля и состав -----------------------------------

    @Test
    void patchRejectsForbiddenFieldsWithDocumentedMessage() {
        for (String forbiddenField : List.of(
                "kind", "status", "owner_user_id", "owner_org_id",
                "created_by", "comment", "warehouse_item_id")) {
            User user = user(USER_ID);
            Request removal = removal(RequestStatus.ACTIVE, user);
            authenticatePersonal(user, removal);
            when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);

            RequestItemPatchDto patch = RequestItemPatchDto.builder()
                    .id(ITEM_ID)
                    .pricePerUnit(new BigDecimal("100.00"))
                    .forbiddenFields(Map.of(forbiddenField, "value"))
                    .build();

            BusinessException error = assertThrows(BusinessException.class,
                    () -> requestService.patchRequest(
                            REQUEST_ID.toString(), List.of(patch), KEYCLOAK_ID, null));

            assertEquals(FORBIDDEN_FIELD_MESSAGE, error.getMessage());
            verifyNoInteractions(requestItemRepository);
        }
    }

    @Test
    void patchRejectsRowThatDoesNotBelongToTheRequest() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        RequestItem item = requestItem(removal, user, "10");
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);
        when(requestItemRepository.findByRequest_Id(REQUEST_ID)).thenReturn(List.of(item));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(UUID.randomUUID(), "100.00", "1")),
                        KEYCLOAK_ID, null));

        assertEquals(FORBIDDEN_FIELD_MESSAGE, error.getMessage());
        verify(requestItemRepository, never()).saveAll(any());
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void patchRejectsPriceNotGreaterThanZero() {
        assertInvalidPatchField("0.00", "1", PRICE_MESSAGE);
    }

    @Test
    void patchRejectsNegativePrice() {
        assertInvalidPatchField("-0.01", "1", PRICE_MESSAGE);
    }

    @Test
    void patchRejectsZeroMinQuantity() {
        assertInvalidPatchField("100.00", "0", MIN_QUANTITY_MESSAGE);
    }

    @Test
    void patchRejectsMinQuantityGreaterThanStock() {
        assertInvalidPatchField("100.00", "11", MIN_QUANTITY_MESSAGE);
    }

    private void assertInvalidPatchField(String price, String minQuantity, String expectedMessage) {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        RequestItem item = requestItem(removal, user, "10");
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);
        when(requestItemRepository.findByRequest_Id(REQUEST_ID)).thenReturn(List.of(item));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, price, minQuantity)),
                        KEYCLOAK_ID, null));

        assertEquals(expectedMessage, error.getMessage());
        verify(requestItemRepository, never()).saveAll(any());
    }

    // --- PATCH: статус и сделки ---------------------------------------------

    @Test
    void patchRejectedWhenRequestHasAnyDeal() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, "100.00", "1")),
                        KEYCLOAK_ID, null));

        assertEquals(REMOVAL_HAS_DEALS_MESSAGE, error.getMessage());
        assertEquals(RequestStatus.ACTIVE, removal.getStatus());
        verifyNoInteractions(requestItemRepository);
    }

    @Test
    void patchRejectedWhenRequestIsNotActive() {
        for (RequestStatus status : List.of(
                RequestStatus.EXPIRED, RequestStatus.CANCELLED,
                RequestStatus.FULFILLED, RequestStatus.BLOCKED)) {
            User user = user(USER_ID);
            Request removal = removal(status, user);
            authenticatePersonal(user, removal);

            ConflictException error = assertThrows(ConflictException.class,
                    () -> requestService.patchRequest(
                            REQUEST_ID.toString(),
                            List.of(patch(ITEM_ID, "100.00", "1")),
                            KEYCLOAK_ID, null));

            assertEquals(REMOVAL_UNAVAILABLE_MESSAGE, error.getMessage());
            verifyNoInteractions(dealRepository, requestItemRepository);
        }
    }

    @Test
    void patchRejectedWhenLotHasDealsUsesLotMessage() {
        User user = user(USER_ID);
        Request lot = lot(RequestStatus.ACTIVE, user);
        authenticatePersonal(user, lot);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, "100.00", "1")),
                        KEYCLOAK_ID, null));

        assertEquals("Нельзя изменить: по лоту есть сделки", error.getMessage());
        verifyNoInteractions(requestItemRepository);
    }

    @Test
    void patchRejectedForForeignIdWithNotFound() {
        User user = user(USER_ID);
        Request foreign = removal(RequestStatus.ACTIVE, user(OTHER_USER_ID));
        authenticatePersonal(user, foreign);

        assertThrows(NotFoundException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, "100.00", "1")),
                        KEYCLOAK_ID, null));

        verifyNoInteractions(dealRepository, requestItemRepository);
    }

    @Test
    void patchRejectedForUnknownIdWithNotFound() {
        User user = user(USER_ID);
        when(userAccessValidator.resolveContext(null, KEYCLOAK_ID))
                .thenReturn(new SiteContextDto(null, user));
        when(requestRepository.findById(REQUEST_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, "100.00", "1")),
                        KEYCLOAK_ID, null));

        verifyNoInteractions(dealRepository, requestItemRepository);
    }

    @Test
    void patchRejectedForAdmin() {
        User admin = user(USER_ID);
        authenticateContext(admin);
        doThrow(new ForbiddenException("Нет доступа"))
                .when(userAccessValidator).requireNotAdmin(admin);

        assertThrows(ForbiddenException.class,
                () -> requestService.patchRequest(
                        REQUEST_ID.toString(),
                        List.of(patch(ITEM_ID, "100.00", "1")),
                        KEYCLOAK_ID, null));

        verifyNoInteractions(requestRepository, dealRepository, requestItemRepository);
    }

    // --- cancel: успешное снятие ---------------------------------------------

    @Test
    void cancelActiveRemovalWithoutActiveDealsMovesToCancelled() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        RequestItem item = requestItem(removal, user, "10");
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_IdAndStatusIn(
                REQUEST_ID, ACTIVE_DEAL_STATUSES)).thenReturn(false);
        when(dealRepository.existsBySellItem_Request_Id(REQUEST_ID)).thenReturn(false);
        when(requestItemRepository.findByRequest_Id(REQUEST_ID)).thenReturn(List.of(item));
        stubConfirmedQuantities();
        stubActiveDealsPresence(false);

        RequestResponseDto response = requestService.cancelRequest(
                REQUEST_ID.toString(), KEYCLOAK_ID, null);

        assertEquals(RequestStatus.CANCELLED, removal.getStatus());
        assertEquals(RequestStatus.CANCELLED, response.getStatus());
        assertNotNull(removal.getUpdatedAt());
        verify(requestRepository).saveAndFlush(removal);
        // Строки снимаются каскадом, чтобы индекс активной продажи отпустил позицию.
        verify(requestItemRepository).updateStatusByRequestId(REQUEST_ID, RequestStatus.CANCELLED);
        verify(requestRepository, never()).delete(any(Request.class));
        verify(requestRepository, never()).deleteById(any(UUID.class));
        verify(requestItemRepository, never()).delete(any(RequestItem.class));
    }

    @Test
    void cancelRejectedWithActiveDeals() {
        User user = user(USER_ID);
        Request removal = removal(RequestStatus.ACTIVE, user);
        authenticatePersonal(user, removal);
        when(dealRepository.existsBySellItem_Request_IdAndStatusIn(
                REQUEST_ID, ACTIVE_DEAL_STATUSES)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.cancelRequest(REQUEST_ID.toString(), KEYCLOAK_ID, null));

        assertEquals(REMOVAL_HAS_ACTIVE_DEALS_MESSAGE, error.getMessage());
        assertEquals(RequestStatus.ACTIVE, removal.getStatus());
        verify(requestRepository, never()).saveAndFlush(any());
        verify(requestItemRepository, never()).updateStatusByRequestId(any(), any());
    }

    @Test
    void cancelRejectedWhenRequestIsNotActive() {
        for (RequestStatus status : List.of(
                RequestStatus.EXPIRED, RequestStatus.CANCELLED,
                RequestStatus.FULFILLED, RequestStatus.BLOCKED)) {
            User user = user(USER_ID);
            Request removal = removal(status, user);
            authenticatePersonal(user, removal);

            ConflictException error = assertThrows(ConflictException.class,
                    () -> requestService.cancelRequest(REQUEST_ID.toString(), KEYCLOAK_ID, null));

            assertEquals(REMOVAL_UNAVAILABLE_MESSAGE, error.getMessage());
            assertEquals(status, removal.getStatus());
            verifyNoInteractions(dealRepository, requestItemRepository);
        }
    }

    @Test
    void cancelRejectedWhenLotIsExpiredUsesLotMessage() {
        User user = user(USER_ID);
        Request lot = lot(RequestStatus.EXPIRED, user);
        authenticatePersonal(user, lot);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.cancelRequest(REQUEST_ID.toString(), KEYCLOAK_ID, null));

        assertEquals("Лот недоступен", error.getMessage());
        verifyNoInteractions(dealRepository, requestItemRepository);
    }

    @Test
    void cancelRejectedForForeignIdWithNotFound() {
        User user = user(USER_ID);
        Request foreign = removal(RequestStatus.ACTIVE, user(OTHER_USER_ID));
        authenticatePersonal(user, foreign);

        assertThrows(NotFoundException.class,
                () -> requestService.cancelRequest(REQUEST_ID.toString(), KEYCLOAK_ID, null));

        verifyNoInteractions(dealRepository, requestItemRepository);
    }

    @Test
    void cancelRejectedForAdmin() {
        User admin = user(USER_ID);
        authenticateContext(admin);
        doThrow(new ForbiddenException("Нет доступа"))
                .when(userAccessValidator).requireNotAdmin(admin);

        assertThrows(ForbiddenException.class,
                () -> requestService.cancelRequest(REQUEST_ID.toString(), KEYCLOAK_ID, null));

        verifyNoInteractions(requestRepository, dealRepository, requestItemRepository);
    }

    // --- вспомогательные методы ---------------------------------------------

    private void authenticatePersonal(User user, Request request) {
        when(userAccessValidator.resolveContext(null, KEYCLOAK_ID))
                .thenReturn(new SiteContextDto(null, user));
        when(requestRepository.findById(REQUEST_ID)).thenReturn(Optional.of(request));
    }

    private void authenticateContext(User user) {
        when(userAccessValidator.resolveContext(null, KEYCLOAK_ID))
                .thenReturn(new SiteContextDto(null, user));
    }

    private void stubConfirmedQuantities() {
        when(dealRepository.sumConfirmedQuantityBySellItemIds(anyCollection(), eq(DealStatus.CONFIRMED)))
                .thenReturn(List.of());
    }

    private void stubActiveDealsPresence(boolean hasActiveDeals) {
        when(dealRepository.existsBySellItem_Request_IdAndStatusIn(REQUEST_ID, ACTIVE_DEAL_STATUSES))
                .thenReturn(hasActiveDeals);
    }

    private RequestItemPatchDto patch(UUID itemId, String price, String minQuantity) {
        return RequestItemPatchDto.builder()
                .id(itemId)
                .pricePerUnit(price == null ? null : new BigDecimal(price))
                .minQuantity(minQuantity == null ? null : new BigDecimal(minQuantity))
                .build();
    }

    private Request lot(RequestStatus status, User owner) {
        return Request.builder()
                .id(REQUEST_ID)
                .kind(RequestKind.SELL)
                .ownerUser(owner)
                .createdBy(owner)
                .status(status)
                .pickupAvailable(true)
                .deliveryAvailable(false)
                .createdAt(CREATED_AT)
                .updatedAt(UPDATED_AT)
                .build();
    }

    private Request removal(RequestStatus status, User owner) {
        return Request.builder()
                .id(REQUEST_ID)
                .kind(RequestKind.SELL)
                .ownerUser(owner)
                .createdBy(owner)
                .status(status)
                .pickupAvailable(true)
                .deliveryAvailable(false)
                .deadlineAt(DEADLINE_AT)
                .desiredDate(LocalDate.of(2027, 1, 5))
                .createdAt(CREATED_AT)
                .updatedAt(UPDATED_AT)
                .build();
    }

    private RequestItem requestItem(Request request, User owner, String stock) {
        WarehousItem warehouseItem = WarehousItem.builder()
                .id(WAREHOUSE_ITEM_ID)
                .ownerUser(owner)
                .site(Site.builder().id(SITE_ID).name("Склад").build())
                .title("Цемент М500")
                .quantity(new BigDecimal(stock))
                .unit(Unit.KG)
                .build();
        return RequestItem.builder()
                .id(ITEM_ID)
                .request(request)
                .kind(RequestKind.SELL)
                .requestStatus(request.getStatus())
                .warehouseItem(warehouseItem)
                .pricePerUnit(new BigDecimal("100.00"))
                .minQuantity(BigDecimal.ONE)
                .build();
    }

    private User user(UUID id) {
        return User.builder()
                .id(id)
                .keycloakId(UUID.randomUUID())
                .email("user@example.com")
                .phone("+70000000000")
                .fullName("Тестовый пользователь")
                .build();
    }
}

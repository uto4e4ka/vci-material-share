package com.vci_material_share.vci_material_share.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.request.RequestItemDto;
import com.vci_material_share.vci_material_share.dto.request.RequestItemRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.mapper.RequestMapper;
import com.vci_material_share.vci_material_share.repository.DealRepository;
import com.vci_material_share.vci_material_share.repository.RequestItemRepository;
import com.vci_material_share.vci_material_share.repository.RequestRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

/**
 * Юнит-тесты только для публикации лота: {@link RequestService#publicRequest}.
 *
 * <p>Ожидания взяты из аналитики «Лоты» (BR-01…BR-11) и контракта [BE] §1.
 * Проверяем, что сервис делает ровно одну операцию: валидирует вход,
 * сохраняет шапку и строки и отдаёт объект лота.</p>
 */
@ExtendWith(MockitoExtension.class)
class RequestServiceTest {

    private static final String KEYCLOAK_ID = UUID.randomUUID().toString();
    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID OTHER_USER_ID = UUID.randomUUID();
    private static final UUID ORG_ID = UUID.randomUUID();
    private static final UUID OTHER_ORG_ID = UUID.randomUUID();
    private static final UUID ITEM_ID = UUID.randomUUID();
    private static final UUID SECOND_ITEM_ID = UUID.randomUUID();
    private static final UUID REQUEST_ID = UUID.randomUUID();
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final String SITE_NAME = "Склад на Ленина";
    private static final String ITEM_TITLE = "Цемент М500";
    private static final OffsetDateTime CREATED_AT =
            OffsetDateTime.of(2026, 1, 1, 10, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime FUTURE_DEADLINE =
            OffsetDateTime.now().plusDays(7).withNano(0);
    private static final LocalDate FUTURE_DESIRED_DATE =
            FUTURE_DEADLINE.toLocalDate().minusDays(2);
    private static final LocalTime DESIRED_TIME = LocalTime.of(10, 0);

    private static final String EMPTY_ITEMS_MESSAGE = "Выберите хотя бы одну позицию";
    private static final String DUPLICATE_ITEM_MESSAGE = "Позиция уже выбрана";
    private static final String ITEM_UNAVAILABLE_MESSAGE = "Позиция недоступна для публикации";
    private static final String ITEM_ALREADY_IN_SELL_MESSAGE = "Позиция уже выставлена в другой продаже";
    private static final String INVALID_KIND_MESSAGE = "Недопустимый вид заявки";
    private static final String CHOOSE_PICKUP_METHOD_MESSAGE = "Выберите хотя бы один способ получения";
    private static final String PRICE_MESSAGE = "Укажите цену больше нуля";
    private static final String MIN_QUANTITY_MESSAGE =
            "Минимальная партия должна быть больше нуля и не больше остатка";
    private static final String NO_ACCESS_MESSAGE = "Нет доступа";
    private static final String MISSING_DESIRED_DATE_MESSAGE = "Укажите желаемую дату вывоза";
    private static final String DESIRED_DATE_WITHOUT_DEADLINE_MESSAGE =
            "Желаемая дата задаётся только вместе со сроком актуальности";
    private static final String DESIRED_DATE_AFTER_DEADLINE_MESSAGE =
            "Желаемая дата не может быть позже срока";
    private static final String DEADLINE_IN_PAST_MESSAGE = "Срок должен быть позже текущего момента";
    private static final String DESIRED_DATE_IN_PAST_MESSAGE =
            "Желаемая дата не может быть раньше сегодняшней";
    private static final String INVALID_DATE_FORMAT_MESSAGE = "Недопустимый формат даты";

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

    // --- успешное создание --------------------------------------------------

    @Test
    void createsPersonalLotWithActiveStatusAndOwnerFromContext() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem warehouseItem = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(warehouseItem);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "350.00", 5)), KEYCLOAK_ID, null);

        assertEquals(REQUEST_ID, response.getId());
        assertEquals(RequestKind.SELL, response.getKind());
        assertEquals(RequestStatus.ACTIVE, response.getStatus());
        assertEquals(SaleType.LOT, response.getSaleType());
        assertEquals(USER_ID, response.getOwnerUserId());
        assertNull(response.getOwnerOrgId());
        assertEquals(USER_ID, response.getCreatedBy());
        assertEquals(CREATED_AT.toString(), response.getCreatedAt());
        assertTrue(response.getPickupAvailable());
        assertTrue(response.getDeliveryAvailable());
        assertFalse(response.getHasDeals());
        assertFalse(response.getHasActiveDeals());
        assertNull(response.getDeadlineAt());
        assertNull(response.getDesiredDate());
        assertNull(response.getDesiredTime());

        assertEquals(1, response.getItems().size());
        RequestItemDto line = response.getItems().get(0);
        assertEquals(ITEM_ID, line.getWarehouseItemId());
        assertEquals(new BigDecimal("350.00"), line.getPricePerUnit());
        assertEquals(BigDecimal.valueOf(5), line.getMinQuantity());
        assertEquals(ITEM_TITLE, line.getTitle());
        assertEquals(new BigDecimal("10"), line.getQuantity());
        assertEquals(Unit.KG, line.getUnit());
        assertEquals(new BigDecimal("10"), line.getFreeQuantity());
        assertEquals(SITE_ID, line.getSiteId());
        assertEquals(SITE_NAME, line.getSiteName());
        assertNotNull(line.getId());
    }

    @Test
    void savesLotHeaderWithStatusKindOwnerAndDeliveryFlags() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem warehouseItem = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(warehouseItem);
        stubPersistence();

        requestService.publicRequest(dto(line(ITEM_ID, "100.00", 1)), KEYCLOAK_ID, null);

        Request saved = savedRequest();
        assertEquals(RequestKind.SELL, saved.getKind());
        assertEquals(RequestStatus.ACTIVE, saved.getStatus());
        assertSame(user, saved.getOwnerUser());
        assertNull(saved.getOwnerOrganization());
        assertSame(user, saved.getCreatedBy());
        assertEquals(Boolean.TRUE, saved.getPickupAvailable());
        assertEquals(Boolean.TRUE, saved.getDeliveryAvailable());
        assertNull(saved.getDeadlineAt());
        assertNull(saved.getDesiredDate());
        assertNull(saved.getDesiredTime());
        assertNull(saved.getLocation());
        assertNull(saved.getRadiusKm());
        assertNull(saved.getComment());
        assertNotNull(saved.getUpdatedAt());
    }

    @Test
    void savesItemsWithKindAndStatusCopiedFromHeader() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem warehouseItem = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(warehouseItem);
        stubPersistence();

        requestService.publicRequest(dto(line(ITEM_ID, "350.00", 5)), KEYCLOAK_ID, null);

        Request saved = savedRequest();
        RequestItem item = savedItems().get(0);
        assertSame(saved, item.getRequest());
        assertEquals(RequestKind.SELL, item.getKind());
        assertEquals(RequestStatus.ACTIVE, item.getRequestStatus());
        assertSame(warehouseItem, item.getWarehouseItem());
        assertEquals(new BigDecimal("350.00"), item.getPricePerUnit());
        assertEquals(BigDecimal.valueOf(5), item.getMinQuantity());

        // У лота количество, единица и категория берутся из позиции, в строке не хранятся.
        assertNull(item.getQuantity());
        assertNull(item.getUnit());
        assertNull(item.getCategory());
    }

    @Test
    void createsLotInOrganizationContextWithOrganizationAsOwner() {
        User user = user(USER_ID);
        Organization organization = organization(ORG_ID);
        authenticateOrganization(user, organization);
        WarehousItem warehouseItem = warehouseItem(ITEM_ID, null, organization, "4");
        stubItemsFound(warehouseItem);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "20.00", 1)), KEYCLOAK_ID, ORG_ID.toString());

        assertEquals(ORG_ID, response.getOwnerOrgId());
        assertNull(response.getOwnerUserId());
        assertEquals(USER_ID, response.getCreatedBy());

        Request saved = savedRequest();
        assertSame(organization, saved.getOwnerOrganization());
        assertNull(saved.getOwnerUser());
        assertSame(user, saved.getCreatedBy());
    }

    @Test
    void supportsSeveralItemsAndKeepsTheirOwnPriceAndMinQuantity() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem first = warehouseItem(ITEM_ID, user, null, "4");
        WarehousItem second = warehouseItem(SECOND_ITEM_ID, user, null, "6.5");
        stubItemsFound(first, second);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "10.00", 2), line(SECOND_ITEM_ID, "20.50", 3)),
                KEYCLOAK_ID,
                null);

        assertEquals(2, response.getItems().size());
        RequestItemDto firstLine = response.getItems().get(0);
        assertEquals(ITEM_ID, firstLine.getWarehouseItemId());
        assertEquals(new BigDecimal("10.00"), firstLine.getPricePerUnit());
        assertEquals(BigDecimal.valueOf(2), firstLine.getMinQuantity());
        assertEquals(new BigDecimal("4"), firstLine.getQuantity());

        RequestItemDto secondLine = response.getItems().get(1);
        assertEquals(SECOND_ITEM_ID, secondLine.getWarehouseItemId());
        assertEquals(new BigDecimal("20.50"), secondLine.getPricePerUnit());
        assertEquals(BigDecimal.valueOf(3), secondLine.getMinQuantity());
        assertEquals(new BigDecimal("6.5"), secondLine.getQuantity());

        assertEquals(2, savedItems().size());
    }

    @Test
    void defaultsMinQuantityToOneWhenNotProvided() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "7");
        stubItemsFound(item);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "10.00", null)), KEYCLOAK_ID, null);

        assertEquals(BigDecimal.ONE, response.getItems().get(0).getMinQuantity());
        assertEquals(BigDecimal.ONE, savedItems().get(0).getMinQuantity());
    }

    @Test
    void acceptsMinQuantityEqualToRemainingStock() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "5");
        stubItemsFound(item);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "10.00", 5)), KEYCLOAK_ID, null);

        assertEquals(BigDecimal.valueOf(5), response.getItems().get(0).getMinQuantity());
    }

    @Test
    void acceptsPickupOnly() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setDeliveryAvailable(false);

        RequestResponseDto response = requestService.publicRequest(request, KEYCLOAK_ID, null);

        assertTrue(response.getPickupAvailable());
        assertFalse(response.getDeliveryAvailable());
    }

    @Test
    void acceptsDeliveryOnly() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setPickupAvailable(false);

        RequestResponseDto response = requestService.publicRequest(request, KEYCLOAK_ID, null);

        assertFalse(response.getPickupAvailable());
        assertTrue(response.getDeliveryAvailable());
    }

    @Test
    void newLotHasNoDealsAndDealRepositoryIsNotTouched() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null);

        assertFalse(response.getHasDeals());
        assertFalse(response.getHasActiveDeals());
        verifyNoInteractions(dealRepository);
    }

    @Test
    void keepsPriceWithTwoDecimalPlaces() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                dto(line(ITEM_ID, "0.01", 1)), KEYCLOAK_ID, null);

        assertEquals(new BigDecimal("0.01"), response.getItems().get(0).getPricePerUnit());
    }

    @Test
    void savesHeaderBeforeItems() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null);

        InOrder order = inOrder(requestRepository, requestItemRepository);
        order.verify(requestRepository).saveAndFlush(any(Request.class));
        order.verify(requestItemRepository).saveAll(anyList());
    }

    @Test
    void creationIsTransactional() throws NoSuchMethodException {
        Transactional transactional = RequestService.class
                .getMethod("publicRequest", RequestRequestDto.class, String.class, String.class)
                .getAnnotation(Transactional.class);

        assertNotNull(transactional, "шапка и строки лота должны сохраняться в одной транзакции");
    }

    // --- заявка на вывоз ----------------------------------------------------

    @Test
    void createsRemovalWithDeadlineDesiredDateAndTime() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                removalDto(line(ITEM_ID, "350.00", 5)), KEYCLOAK_ID, null);

        assertEquals(SaleType.REMOVAL, response.getSaleType());
        assertEquals(RequestStatus.ACTIVE, response.getStatus());
        assertEquals(FUTURE_DEADLINE.toInstant().toString(), response.getDeadlineAt());
        assertEquals(FUTURE_DESIRED_DATE.toString(), response.getDesiredDate());
        assertEquals("10:00", response.getDesiredTime());

        Request saved = savedRequest();
        assertEquals(RequestKind.SELL, saved.getKind());
        assertEquals(RequestStatus.ACTIVE, saved.getStatus());
        assertEquals(FUTURE_DEADLINE, saved.getDeadlineAt());
        assertEquals(FUTURE_DESIRED_DATE, saved.getDesiredDate());
        assertEquals(DESIRED_TIME, saved.getDesiredTime());

        RequestItem savedItem = savedItems().get(0);
        assertEquals(RequestKind.SELL, savedItem.getKind());
        assertEquals(RequestStatus.ACTIVE, savedItem.getRequestStatus());
    }

    @Test
    void createsRemovalWithoutDesiredTime() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        stubPersistence();

        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredTime(null);

        RequestResponseDto response = requestService.publicRequest(request, KEYCLOAK_ID, null);

        assertEquals(SaleType.REMOVAL, response.getSaleType());
        assertNull(response.getDesiredTime());
        assertNull(savedRequest().getDesiredTime());
    }

    @Test
    void createsRemovalInOrganizationContextWithOrganizationAsOwner() {
        User user = user(USER_ID);
        Organization organization = organization(ORG_ID);
        authenticateOrganization(user, organization);
        stubItemsFound(warehouseItem(ITEM_ID, null, organization, "4"));
        stubPersistence();

        RequestResponseDto response = requestService.publicRequest(
                removalDto(line(ITEM_ID, "20.00", 1)), KEYCLOAK_ID, ORG_ID.toString());

        assertEquals(SaleType.REMOVAL, response.getSaleType());
        assertEquals(ORG_ID, response.getOwnerOrgId());
        assertNull(response.getOwnerUserId());
        assertSame(organization, savedRequest().getOwnerOrganization());
    }

    @Test
    void acceptsDesiredDateEqualToDeadlineDate() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, user, null, "10"));
        stubPersistence();

        OffsetDateTime deadline = FUTURE_DESIRED_DATE.atTime(18, 0)
                .atOffset(FUTURE_DEADLINE.getOffset());
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDeadlineAt(deadline.toString());
        request.setDesiredDate(FUTURE_DESIRED_DATE.toString());

        RequestResponseDto response = requestService.publicRequest(request, KEYCLOAK_ID, null);

        assertEquals(FUTURE_DESIRED_DATE.toString(), response.getDesiredDate());
        assertEquals(deadline, savedRequest().getDeadlineAt());
    }

    @Test
    void rejectsRemovalWithoutDesiredDate() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate(null);
        request.setDesiredTime(null);

        assertDatesRejected(request, MISSING_DESIRED_DATE_MESSAGE);
    }

    @Test
    void rejectsDesiredDateWithoutDeadline() {
        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate(FUTURE_DESIRED_DATE.toString());

        assertDatesRejected(request, DESIRED_DATE_WITHOUT_DEADLINE_MESSAGE);
    }

    @Test
    void rejectsDesiredTimeWithoutDeadline() {
        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setDesiredTime(DESIRED_TIME.toString());

        assertDatesRejected(request, DESIRED_DATE_WITHOUT_DEADLINE_MESSAGE);
    }

    @Test
    void rejectsDesiredTimeWithoutDesiredDate() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate(null);

        assertDatesRejected(request, MISSING_DESIRED_DATE_MESSAGE);
    }

    @Test
    void rejectsDesiredDateAfterDeadline() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate(FUTURE_DEADLINE.toLocalDate().plusDays(1).toString());

        assertDatesRejected(request, DESIRED_DATE_AFTER_DEADLINE_MESSAGE);
    }

    @Test
    void rejectsDeadlineInPast() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDeadlineAt(OffsetDateTime.now().minusDays(1).withNano(0).toString());
        request.setDesiredDate(LocalDate.now().toString());

        assertDatesRejected(request, DEADLINE_IN_PAST_MESSAGE);
    }

    @Test
    void rejectsDesiredDateInPast() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate(LocalDate.now().minusDays(1).toString());

        assertDatesRejected(request, DESIRED_DATE_IN_PAST_MESSAGE);
    }

    @Test
    void rejectsInvalidDeadlineFormat() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDeadlineAt("2026-12-05 18:00");

        assertDatesRejected(request, INVALID_DATE_FORMAT_MESSAGE);
    }

    @Test
    void rejectsInvalidDesiredDateFormat() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredDate("05.12.2026");

        assertDatesRejected(request, INVALID_DATE_FORMAT_MESSAGE);
    }

    @Test
    void rejectsInvalidDesiredTimeFormat() {
        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setDesiredTime("10-00");

        assertDatesRejected(request, INVALID_DATE_FORMAT_MESSAGE);
    }

    @Test
    void rejectsRemovalWhenItemAlreadyInActiveSale() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, user, null, "10"));
        when(warehouseItemRepository.hasActiveSell(ITEM_ID)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.publicRequest(
                        removalDto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_ALREADY_IN_SELL_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsRemovalWithoutDeliveryMethod() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = removalDto(line(ITEM_ID, "10.00", 1));
        request.setPickupAvailable(false);
        request.setDeliveryAvailable(false);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(CHOOSE_PICKUP_METHOD_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    // --- доступ -------------------------------------------------------------

    @Test
    void rejectsBlockedUserBeforeReadingBody() {
        when(userAccessValidator.requireActiveUser(KEYCLOAK_ID))
                .thenThrow(new ForbiddenException(NO_ACCESS_MESSAGE));

        ForbiddenException error = assertThrows(ForbiddenException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(NO_ACCESS_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsAdminBeforeReadingBody() {
        User admin = user(USER_ID);
        admin.setAdmin(true);
        when(userAccessValidator.requireActiveUser(KEYCLOAK_ID)).thenReturn(admin);
        doThrow(new ForbiddenException(NO_ACCESS_MESSAGE))
                .when(userAccessValidator).requireNotAdmin(admin);

        ForbiddenException error = assertThrows(ForbiddenException.class,
                () -> requestService.publicRequest(dtoWithoutItems(), KEYCLOAK_ID, null));

        assertEquals(NO_ACCESS_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsNonMemberOfOrganizationContext() {
        User user = user(USER_ID);
        when(userAccessValidator.requireActiveUser(KEYCLOAK_ID)).thenReturn(user);
        when(userAccessValidator.resolveContext(ORG_ID.toString(), KEYCLOAK_ID))
                .thenThrow(new ForbiddenException(NO_ACCESS_MESSAGE));

        ForbiddenException error = assertThrows(ForbiddenException.class,
                () -> requestService.publicRequest(
                        dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, ORG_ID.toString()));

        assertEquals(NO_ACCESS_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    // --- вид заявки и способы получения ------------------------------------

    @Test
    void rejectsBuyKind() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setKind("buy");

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(INVALID_KIND_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsBlankKind() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setKind(" ");

        assertThrows(InvalidEnumValueException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));
        assertNothingPersisted();
    }

    @Test
    void rejectsNullKind() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setKind(null);

        assertThrows(InvalidEnumValueException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));
        assertNothingPersisted();
    }

    @Test
    void rejectsLotWhenBothDeliveryMethodsAreDisabled() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setPickupAvailable(false);
        request.setDeliveryAvailable(false);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(CHOOSE_PICKUP_METHOD_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsLotWhenDeliveryMethodsAreNotSpecified() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setPickupAvailable(null);
        request.setDeliveryAvailable(null);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(CHOOSE_PICKUP_METHOD_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    // --- состав лота --------------------------------------------------------

    @Test
    void rejectsLotWithoutItems() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dtoWithoutItems(), KEYCLOAK_ID, null));

        assertEquals(EMPTY_ITEMS_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsLotWithEmptyItemsList() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(ITEM_ID, "10.00", 1));
        request.setItems(List.of());

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(EMPTY_ITEMS_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsDuplicateWarehouseItemInOneLot() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(
                line(ITEM_ID, "10.00", 1),
                line(ITEM_ID, "20.00", 1));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(DUPLICATE_ITEM_MESSAGE, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    @Test
    void rejectsNonUuidWarehouseItemId() {
        User user = user(USER_ID);
        authenticatePersonal(user);

        RequestRequestDto request = dto(line(null, "10.00", 1));
        RequestItemRequestDto line = request.getItems().get(0);
        line.setWarehouseItemId("not-a-uuid");

        assertThrows(InvalidUuidException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));
        assertNothingPersisted();
    }

    @Test
    void rejectsUnknownWarehouseItem() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        when(warehouseItemRepository.findAllById(any())).thenReturn(List.of());

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsForeignWarehouseItem() {
        User user = user(USER_ID);
        User otherUser = user(OTHER_USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, otherUser, null, "10"));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsDeletedWarehouseItem() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        item.setDeletedAt(CREATED_AT);
        stubItemsFound(item);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsOrganizationItemInPersonalContext() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, null, organization(ORG_ID), "10"));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsPersonalItemInOrganizationContext() {
        User user = user(USER_ID);
        Organization organization = organization(ORG_ID);
        authenticateOrganization(user, organization);
        stubItemsFound(warehouseItem(ITEM_ID, user, null, "10"));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(
                        dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, ORG_ID.toString()));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsItemOfAnotherOrganization() {
        User user = user(USER_ID);
        Organization organization = organization(ORG_ID);
        authenticateOrganization(user, organization);
        stubItemsFound(warehouseItem(ITEM_ID, null, organization(OTHER_ORG_ID), "10"));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(
                        dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, ORG_ID.toString()));

        assertEquals(ITEM_UNAVAILABLE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    @Test
    void rejectsItemAlreadyPlacedInActiveSale() {
        User user = user(USER_ID);
        authenticatePersonal(user);
        WarehousItem item = warehouseItem(ITEM_ID, user, null, "10");
        stubItemsFound(item);
        when(warehouseItemRepository.hasActiveSell(ITEM_ID)).thenReturn(true);

        ConflictException error = assertThrows(ConflictException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", 1)), KEYCLOAK_ID, null));

        assertEquals(ITEM_ALREADY_IN_SELL_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    // --- цена ---------------------------------------------------------------

    @Test
    void rejectsNullPrice() {
        assertPriceRejected(null);
    }

    @Test
    void rejectsZeroPrice() {
        assertPriceRejected("0.00");
    }

    @Test
    void rejectsNegativePrice() {
        assertPriceRejected("-0.01");
    }

    private void assertPriceRejected(String price) {
        User user = user(USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, user, null, "10"));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, price, 1)), KEYCLOAK_ID, null));

        assertEquals(PRICE_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    // --- минимальная партия -------------------------------------------------

    @Test
    void rejectsZeroMinQuantity() {
        assertMinQuantityRejected(0, "10");
    }

    @Test
    void rejectsNegativeMinQuantity() {
        assertMinQuantityRejected(-1, "10");
    }

    @Test
    void rejectsMinQuantityGreaterThanRemainingStock() {
        assertMinQuantityRejected(11, "10");
    }

    @Test
    void rejectsMinQuantityGreaterThanFractionalStock() {
        assertMinQuantityRejected(3, "2.5");
    }

    private void assertMinQuantityRejected(int minQuantity, String stock) {
        User user = user(USER_ID);
        authenticatePersonal(user);
        stubItemsFound(warehouseItem(ITEM_ID, user, null, stock));

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(dto(line(ITEM_ID, "10.00", minQuantity)), KEYCLOAK_ID, null));

        assertEquals(MIN_QUANTITY_MESSAGE, error.getMessage());
        assertNothingPersisted();
    }

    // --- вспомогательные методы --------------------------------------------

    private void assertDatesRejected(RequestRequestDto request, String message) {
        User user = user(USER_ID);
        authenticatePersonal(user);

        BusinessException error = assertThrows(BusinessException.class,
                () -> requestService.publicRequest(request, KEYCLOAK_ID, null));

        assertEquals(message, error.getMessage());
        assertNothingPersisted();
        verifyNoInteractions(warehouseItemRepository);
    }

    private void authenticatePersonal(User user) {
        when(userAccessValidator.requireActiveUser(KEYCLOAK_ID)).thenReturn(user);
        when(userAccessValidator.resolveContext(null, KEYCLOAK_ID))
                .thenReturn(new SiteContextDto(null, user));
    }

    private void authenticateOrganization(User user, Organization organization) {
        when(userAccessValidator.requireActiveUser(KEYCLOAK_ID)).thenReturn(user);
        when(userAccessValidator.resolveContext(ORG_ID.toString(), KEYCLOAK_ID))
                .thenReturn(new SiteContextDto(organization, user));
    }

    private void stubItemsFound(WarehousItem... items) {
        when(warehouseItemRepository.findAllById(any())).thenReturn(Arrays.asList(items));
    }

    private void stubPersistence() {
        when(requestRepository.saveAndFlush(any(Request.class))).thenAnswer(invocation -> {
            Request request = invocation.getArgument(0);
            request.setId(REQUEST_ID);
            request.setCreatedAt(CREATED_AT);
            return request;
        });
        when(requestItemRepository.saveAll(anyList())).thenAnswer(invocation -> {
            List<RequestItem> items = invocation.getArgument(0);
            items.forEach(item -> item.setId(UUID.randomUUID()));
            return items;
        });
    }

    private void assertNothingPersisted() {
        verifyNoInteractions(requestRepository, requestItemRepository);
    }

    private Request savedRequest() {
        ArgumentCaptor<Request> captor = ArgumentCaptor.forClass(Request.class);
        verify(requestRepository).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    private List<RequestItem> savedItems() {
        ArgumentCaptor<Iterable<RequestItem>> captor = ArgumentCaptor.forClass(Iterable.class);
        verify(requestItemRepository).saveAll(captor.capture());
        List<RequestItem> items = new ArrayList<>();
        captor.getValue().forEach(items::add);
        return items;
    }

    private RequestRequestDto dto(RequestItemRequestDto... items) {
        return RequestRequestDto.builder()
                .kind("sell")
                .pickupAvailable(true)
                .deliveryAvailable(true)
                .items(Arrays.asList(items))
                .build();
    }

    private RequestRequestDto dtoWithoutItems() {
        return RequestRequestDto.builder()
                .kind("sell")
                .pickupAvailable(true)
                .deliveryAvailable(true)
                .items(null)
                .build();
    }

    private RequestRequestDto removalDto(RequestItemRequestDto... items) {
        RequestRequestDto request = dto(items);
        request.setDeadlineAt(FUTURE_DEADLINE.toString());
        request.setDesiredDate(FUTURE_DESIRED_DATE.toString());
        request.setDesiredTime(DESIRED_TIME.toString());
        return request;
    }

    private RequestItemRequestDto line(UUID warehouseItemId, String price, Integer minQuantity) {
        return RequestItemRequestDto.builder()
                .warehouseItemId(warehouseItemId == null ? null : warehouseItemId.toString())
                .pricePerUnit(price == null ? null : new BigDecimal(price))
                .minQuantity(minQuantity)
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

    private Organization organization(UUID id) {
        return Organization.builder()
                .id(id)
                .name("ООО Тест")
                .inn("0000000000")
                .legalAddress("Адрес")
                .phone("+70000000000")
                .build();
    }

    private WarehousItem warehouseItem(UUID id, User ownerUser, Organization ownerOrganization, String quantity) {
        return WarehousItem.builder()
                .id(id)
                .ownerUser(ownerUser)
                .ownerOrganization(ownerOrganization)
                .site(Site.builder().id(SITE_ID).name(SITE_NAME).build())
                .title(ITEM_TITLE)
                .quantity(new BigDecimal(quantity))
                .unit(Unit.KG)
                .build();
    }
}

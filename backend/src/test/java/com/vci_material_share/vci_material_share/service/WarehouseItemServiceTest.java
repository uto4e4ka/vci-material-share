package com.vci_material_share.vci_material_share.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.vci_material_share.vci_material_share.Enum.ResponseEnum.UiStatus;
import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.domain.Deal;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.RequestItem;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.ItemCondition;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
import com.vci_material_share.vci_material_share.mapper.WarehouseItemPatchMapper;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

@ExtendWith(MockitoExtension.class)
class WarehouseItemServiceTest {

    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID KEYCLOAK_ID = UUID.randomUUID();
    private static final UUID ORGANIZATION_ID = UUID.randomUUID();
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final UUID ITEM_ID = UUID.randomUUID();
    private static final Integer CATEGORY_ID = 7;
    private static final String BUCKET_PREFIX = "http://minio.local/vci-material-share/";
    private static final String PHOTO_URL =
            BUCKET_PREFIX + "products/user/" + USER_ID + "/photo.jpg";
    private static final String ORG_PHOTO_URL =
            BUCKET_PREFIX + "products/organization/" + ORGANIZATION_ID + "/photo.jpg";
    private static final OffsetDateTime CREATED_AT =
            OffsetDateTime.of(2026, 1, 1, 10, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime UPDATED_AT =
            OffsetDateTime.of(2026, 1, 2, 11, 30, 0, 0, ZoneOffset.UTC);

    @Mock
    private SiteRepository siteRepository;
    @Mock
    private DealRepository dealRepository;
    @Mock
    private CategoryRepository categoryRepository;
    @Mock
    private WarehousePhotoService warehousePhotoService;
    @Mock
    private WarehouseItemRepository warehouseItemRepository;
    @Mock
    private WarehouseItemPhotoRepository warehouseItemPhotoRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private OrganizationRepository organizationRepository;
    @Mock
    private OrganizationMemberRepository organizationMemberRepository;
    @Mock
    private RequestItemRepository requestItemRepository;
    @Mock
    private WarehouseItemPatchMapper warehouseItemPatchMapper;

    private WarehouseItemService warehouseItemService;

    @BeforeEach
    void setUp() {
        UserAccessValidator userAccessValidator = new UserAccessValidator(
                userRepository,
                organizationRepository,
                organizationMemberRepository);
        warehouseItemService = new WarehouseItemService(
                siteRepository,
                dealRepository,
                categoryRepository,
                userAccessValidator,
                warehousePhotoService,
                requestItemRepository,
                warehouseItemRepository,
                warehouseItemPatchMapper,
                warehouseItemPhotoRepository);
    }

    // --- successful creation -------------------------------------------------

    @Test
    void createsPersonalItemWithFreeStatusAndMappedFields() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();

        WarehouseItemResponseDto result = warehouseItemService.createNewWarehouseItem(
                request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null);

        assertEquals(ITEM_ID.toString(), result.getId());
        assertEquals(USER_ID.toString(), result.getOwnerUserId());
        assertNull(result.getOwnerOrganizationId());
        assertEquals(USER_ID.toString(), result.getCreatedBy());
        assertEquals(CATEGORY_ID, result.getCategoryId());
        assertEquals("Стройматериалы", result.getCategoryName());
        assertEquals(SITE_ID.toString(), result.getSiteId());
        assertEquals("Склад", result.getSiteName());
        assertTrue(result.getSiteIsActive());
        assertEquals("Цемент", result.getTitle());
        assertEquals("Описание", result.getDescription());
        assertEquals("NEW", result.getCondition());
        assertEquals(new BigDecimal("10.00"), result.getQuantity());
        assertEquals(Unit.KG, result.getUnit());
        assertEquals("Сухое помещение", result.getStorageConditions());
        assertTrue(result.getLoadingRequired());
        assertFalse(result.getUnloadingRequired());
        assertEquals("free", result.getUiStatus());
        assertEquals("свободна", result.getUiStatusLabel());
        assertFalse(result.getHasActiveSell());
        assertFalse(result.getHasActiveDeals());
        assertTrue(result.getCanEdit());
        assertTrue(result.getCanDelete());
        assertEquals(CREATED_AT.toString(), result.getCreatedAt());
        assertEquals(UPDATED_AT.toString(), result.getUpdatedAt());
        assertEquals(1, result.getPhotos().size());
        assertNotNull(result.getPhotos().get(0).getId());
        assertEquals(PHOTO_URL, result.getPhotos().get(0).getUrl());
        assertEquals((short) 0, result.getPhotos().get(0).getSortOrder());

        WarehousItem saved = captureSavedItem();
        assertSame(user, saved.getOwnerUser());
        assertNull(saved.getOwnerOrganization());
        assertSame(user, saved.getCreatedBy());
        assertEquals(CATEGORY_ID, saved.getCategory().getId());
        assertEquals(SITE_ID, saved.getSite().getId());
        assertEquals("Цемент", saved.getTitle());
        assertEquals("Описание", saved.getDescription());
        assertEquals(ItemCondition.NEW, saved.getCondition());
        assertEquals(new BigDecimal("10.00"), saved.getQuantity());
        assertEquals(Unit.KG, saved.getUnit());
        assertEquals(100, saved.getLengthCm());
        assertEquals(50, saved.getWidthCm());
        assertEquals(30, saved.getHeightCm());
        assertEquals(new BigDecimal("25.500"), saved.getWeightPerUnitKg());
        assertEquals(new BigDecimal("0.1500"), saved.getVolumePerUnitM3());
        assertEquals("Сухое помещение", saved.getStorageConditions());
        assertTrue(saved.isLoadingRequired());
        assertFalse(saved.isUnloadingRequired());

        verify(warehousePhotoService).fileExists(PHOTO_URL);
        verifyNoInteractions(organizationRepository, organizationMemberRepository);
    }

    @Test
    void createsOrganizationItemOwnedByOrganization() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        stubPhotosExist(ORG_PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(organization)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();

        WarehouseItemResponseDto result = warehouseItemService.createNewWarehouseItem(
                request(photo(ORG_PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString());

        assertEquals(ORGANIZATION_ID.toString(), result.getOwnerOrganizationId());
        assertNull(result.getOwnerUserId());

        WarehousItem saved = captureSavedItem();
        assertSame(organization, saved.getOwnerOrganization());
        assertNull(saved.getOwnerUser());
        assertSame(user, saved.getCreatedBy());
    }

    @Test
    void treatsMissingLoadingFlagsAsFalse() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();
        WarehouseItemRequestDto request = request(photo(PHOTO_URL, 0));
        request.setLoadingRequired(null);
        request.setUnloadingRequired(null);

        warehouseItemService.createNewWarehouseItem(request, KEYCLOAK_ID.toString(), null);

        WarehousItem saved = captureSavedItem();
        assertFalse(saved.isLoadingRequired());
        assertFalse(saved.isUnloadingRequired());
    }

    @Test
    void savesAllPhotosKeepingRequestOrder() {
        String secondUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/second.jpg";
        String thirdUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/third.jpg";
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL, secondUrl, thirdUrl);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();

        WarehouseItemResponseDto result = warehouseItemService.createNewWarehouseItem(
                request(photo(PHOTO_URL, 0), photo(secondUrl, 2), photo(thirdUrl, 1)),
                KEYCLOAK_ID.toString(),
                null);

        assertEquals(3, result.getPhotos().size());
        assertEquals(List.of(PHOTO_URL, secondUrl, thirdUrl),
                result.getPhotos().stream().map(photo -> photo.getUrl()).toList());
        assertEquals(List.of((short) 0, (short) 2, (short) 1),
                result.getPhotos().stream().map(photo -> photo.getSortOrder()).toList());

        List<WarehouseItemPhoto> savedPhotos = captureSavedPhotos();
        assertEquals(3, savedPhotos.size());
        WarehousItem savedItem = captureSavedItem();
        savedPhotos.forEach(photo -> assertSame(savedItem, photo.getItem()));
        verify(warehousePhotoService).fileExists(PHOTO_URL);
        verify(warehousePhotoService).fileExists(secondUrl);
        verify(warehousePhotoService).fileExists(thirdUrl);
    }

    @Test
    void disablesEditingWhenItemHasActiveDeals() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();
        when(warehouseItemRepository.hasActiveDeals(ITEM_ID)).thenReturn(true);

        WarehouseItemResponseDto result = warehouseItemService.createNewWarehouseItem(
                request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null);

        assertTrue(result.getHasActiveDeals());
        assertFalse(result.getCanEdit());
        assertTrue(result.getCanDelete());
    }

    // --- photo validation ----------------------------------------------------

    @Test
    void rejectsMissingPhotoBeforeLookingUpSiteOrCategory() {
        authenticate(personalUser());
        when(warehousePhotoService.fileExists(PHOTO_URL)).thenReturn(false);

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Photo with url: " + PHOTO_URL + " not found", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsDuplicatePhotoSortOrders() {
        String secondUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/second.jpg";
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL, secondUrl);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0), photo(secondUrl, 0)),
                        KEYCLOAK_ID.toString(),
                        null));

        assertEquals("Значение SortOrder должны быть уникальными", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsPhotosWithoutZeroSortOrder() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 1)), KEYCLOAK_ID.toString(), null));

        assertEquals("SortOrder должен содержать 0", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsPhotoFromAnotherContext() {
        authenticate(personalUser());
        stubPhotosExist(ORG_PHOTO_URL);

        ForbiddenException exception = assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(ORG_PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Фотография принадлежит другому пользователю или организации", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- site validation -----------------------------------------------------

    @Test
    void rejectsInvalidSiteIdBeforeRepositoryAccess() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);
        WarehouseItemRequestDto request = request(photo(PHOTO_URL, 0));
        request.setSiteId("not-a-uuid");

        InvalidUuidException exception = assertThrows(InvalidUuidException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request, KEYCLOAK_ID.toString(), null));

        assertEquals("Invalid UUID value for site_id: 'not-a-uuid'", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsUnknownSite() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.empty());

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Entity with name: Site with id: " + SITE_ID + " not found", exception.getMessage());
        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsInactiveSite() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        Site inactiveSite = siteOwnedBy(user);
        inactiveSite.setActive(false);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(inactiveSite));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Выберите активную площадку", exception.getMessage());
        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsSiteOwnedByAnotherUserInPersonalContext() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(
                User.builder().id(UUID.randomUUID()).build())));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Выберите активную площадку", exception.getMessage());
        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsPersonalSiteInOrganizationContext() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        stubPhotosExist(ORG_PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));

        assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(ORG_PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString()));

        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsOrganizationSiteInPersonalContext() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(organization())));

        assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsSiteWithoutOwner() {
        authenticate(personalUser());
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(Site.builder()
                .id(SITE_ID)
                .name("Склад")
                .isActive(true)
                .build()));

        assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(categoryRepository, warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- category validation -------------------------------------------------

    @Test
    void rejectsUnknownCategoryWithoutSaving() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.empty());

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("Entity with name: Category with id: " + CATEGORY_ID + " not found", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsCategoryWithChildrenWithoutSaving() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(Category.builder()
                .id(CATEGORY_ID)
                .name("Стройматериалы")
                .children(List.of(Category.builder().id(8).name("Цемент").build()))
                .build()));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        assertEquals("У категории не должно быть потомков", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- access validation ---------------------------------------------------

    @Test
    void rejectsUnknownUserBeforeCheckingPhotos() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository,
                organizationRepository, organizationMemberRepository);
    }

    @Test
    void rejectsBlockedUser() {
        User blocked = User.builder()
                .id(USER_ID)
                .keycloakId(KEYCLOAK_ID)
                .blockedAt(OffsetDateTime.now())
                .build();
        authenticate(blocked);

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository,
                organizationRepository, organizationMemberRepository);
    }

    @Test
    void rejectsAdministrator() {
        authenticate(adminUser());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository,
                organizationRepository, organizationMemberRepository);
    }

    @Test
    void rejectsNonMemberOfOrganization() {
        authenticate(personalUser());
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString()));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsUnknownOrganization() {
        authenticate(personalUser());
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.empty());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString()));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsBlockedOrganization() {
        authenticate(personalUser());
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(Organization.builder()
                .id(ORGANIZATION_ID)
                .blockedAt(OffsetDateTime.now())
                .build()));

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString()));

        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- enum mapping --------------------------------------------------------

    @Test
    void rejectsUnknownCondition() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        WarehouseItemRequestDto request = request(photo(PHOTO_URL, 0));
        request.setCondition("BROKEN");

        InvalidEnumValueException exception = assertThrows(InvalidEnumValueException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request, KEYCLOAK_ID.toString(), null));

        assertEquals("Invalid value 'BROKEN' for enum ItemCondition", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsUnknownUnit() {
        User user = personalUser();
        authenticate(user);
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        WarehouseItemRequestDto request = request(photo(PHOTO_URL, 0));
        request.setUnit("BOTTLE");

        InvalidEnumValueException exception = assertThrows(InvalidEnumValueException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request, KEYCLOAK_ID.toString(), null));

        assertEquals("Invalid value 'BOTTLE' for enum Unit", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- soft delete ---------------------------------------------------------

    @Test
    void softDeleteMarksItemDeletedAndReturnsIt() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemResponseDto result = warehouseItemService.softDelete(
                ITEM_ID.toString(), KEYCLOAK_ID.toString(), null);

        assertNotNull(item.getDeletedAt());
        assertEquals(item.getDeletedAt().toString(), result.getDeletedAt());
        assertFalse(result.getCanEdit());
        assertFalse(result.getCanDelete());
        assertEquals(new BigDecimal("10.00"), item.getQuantity());
        assertEquals(SITE_ID, item.getSite().getId());
        verify(dealRepository).findAllDealsByWarehouseIdAndDealStatus(
                ITEM_ID,
                List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED));
        verify(warehouseItemRepository, times(2)).hasActiveSell(ITEM_ID);
        verify(warehouseItemRepository).flush();
        verify(warehouseItemPhotoRepository, never()).saveAll(anyList());
        verify(warehouseItemPhotoRepository, never()).deleteAllInBatch(any());
        verifyNoInteractions(warehousePhotoService);
    }

    @Test
    void softDeleteRejectsAlreadyDeletedItem() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        item.setDeletedAt(UPDATED_AT);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.softDelete(ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(dealRepository);
    }

    @Test
    void softDeleteRejectsItemFromAnotherContext() {
        authenticate(personalUser());
        WarehousItem item = existingItem(User.builder().id(UUID.randomUUID()).build());
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.softDelete(ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(dealRepository);
    }

    @Test
    void softDeleteRejectsItemWithActiveDeals() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(dealRepository.findAllDealsByWarehouseIdAndDealStatus(eq(ITEM_ID), anyList()))
                .thenReturn(List.of(Deal.builder().build()));

        ConflictException exception = assertThrows(ConflictException.class,
                () -> warehouseItemService.softDelete(ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        assertEquals("Нельзя удалить: по позиции есть активные сделки", exception.getMessage());
        assertNull(item.getDeletedAt());
    }

    @Test
    void softDeleteRejectsItemWithActiveSellWithoutDeals() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(warehouseItemRepository.hasActiveSell(ITEM_ID)).thenReturn(true);

        ConflictException exception = assertThrows(ConflictException.class,
                () -> warehouseItemService.softDelete(ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        assertEquals("Сначала снимите лот или заявку на вывоз", exception.getMessage());
        assertNull(item.getDeletedAt());
    }

    @Test
    void listExcludesDeletedItems() {
        User user = personalUser();
        authenticate(user);
        when(warehouseItemRepository.findAllByOwnerUserIdAndDeletedAtIsNull(USER_ID))
                .thenReturn(List.of(existingItem(user)));

        List<WarehouseItemResponseDto> result =
                warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID.toString());

        assertEquals(1, result.size());
        verify(warehouseItemRepository).findAllByOwnerUserIdAndDeletedAtIsNull(USER_ID);
    }

    @Test
    void listUsesOrganizationContextWhenHeaderIsPresent() {
        User user = personalUser();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(warehouseItemRepository.findAllByOwnerOrganizationIdAndDeletedAtIsNull(ORGANIZATION_ID))
                .thenReturn(List.of());

        List<WarehouseItemResponseDto> result = warehouseItemService.getWarehouseItems(
                ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertTrue(result.isEmpty());
        verify(warehouseItemRepository).findAllByOwnerOrganizationIdAndDeletedAtIsNull(ORGANIZATION_ID);
        verify(warehouseItemRepository, never()).findAllByOwnerUserIdAndDeletedAtIsNull(any());
    }

    // --- extra creation validation ------------------------------------------

    @Test
    void rejectsMissingPhotosBeforeLookingUpAnything() {
        authenticate(personalUser());

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(), KEYCLOAK_ID.toString(), null));

        assertEquals("Нужна хотя бы одна фотография", exception.getMessage());
        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsDuplicatePhotoUrlsBeforeCheckingFiles() {
        authenticate(personalUser());

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0), photo(PHOTO_URL, 1)),
                        KEYCLOAK_ID.toString(),
                        null));

        assertEquals("URL фотографий должны быть уникальными", exception.getMessage());
        verifyNoInteractions(warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    @Test
    void rejectsInvalidOrganizationIdBeforeCheckingPhotos() {
        authenticate(personalUser());

        InvalidUuidException exception = assertThrows(InvalidUuidException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), "not-a-uuid"));

        assertEquals("Invalid UUID value for organizationId: 'not-a-uuid'", exception.getMessage());
        verifyNoInteractions(organizationRepository, organizationMemberRepository,
                warehousePhotoService, siteRepository, categoryRepository,
                warehouseItemRepository, warehouseItemPhotoRepository);
    }

    // --- reading a single item ----------------------------------------------

    @Test
    void getSingleItemReturnsMappedItemWithLotStatus() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        WarehouseItemPhoto photo = storedPhoto(UUID.randomUUID(), PHOTO_URL, 0, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(warehouseItemPhotoRepository.findAllByItemId(ITEM_ID)).thenReturn(List.of(photo));
        when(requestItemRepository.findAllByWarehouseItemId(ITEM_ID))
                .thenReturn(List.of(requestItem(RequestKind.SELL, RequestStatus.ACTIVE,
                        Request.builder().build())));
        when(warehouseItemRepository.hasActiveSell(ITEM_ID)).thenReturn(true);

        WarehouseItemResponseDto result = warehouseItemService.getSingleWarehouseItem(
                ITEM_ID.toString(), null, KEYCLOAK_ID.toString());

        assertEquals(ITEM_ID.toString(), result.getId());
        assertEquals("Цемент", result.getTitle());
        assertEquals("in_lot", result.getUiStatus());
        assertEquals("в лоте", result.getUiStatusLabel());
        assertTrue(result.getHasActiveSell());
        assertFalse(result.getHasActiveDeals());
        assertTrue(result.getCanEdit());
        assertFalse(result.getCanDelete());
        assertEquals(1, result.getPhotos().size());
        assertEquals(photo.getId().toString(), result.getPhotos().get(0).getId());
        assertEquals(PHOTO_URL, result.getPhotos().get(0).getUrl());
        verify(warehouseItemPhotoRepository).findAllByItemId(ITEM_ID);
        verify(requestItemRepository).findAllByWarehouseItemId(ITEM_ID);
    }

    @Test
    void getSingleItemWorksInOrganizationContext() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        WarehousItem item = existingOrganizationItem(organization, user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemResponseDto result = warehouseItemService.getSingleWarehouseItem(
                ITEM_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertEquals(ORGANIZATION_ID.toString(), result.getOwnerOrganizationId());
        assertNull(result.getOwnerUserId());
    }

    @Test
    void getSingleItemRejectsUnknownItem() {
        authenticate(personalUser());
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.empty());

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), null, KEYCLOAK_ID.toString()));

        assertEquals("Позиция склада не найдена", exception.getMessage());
        verifyNoInteractions(warehouseItemPhotoRepository, requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsDeletedItem() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        item.setDeletedAt(UPDATED_AT);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), null, KEYCLOAK_ID.toString()));

        assertEquals("Позиция склада не найдена", exception.getMessage());
        verifyNoInteractions(warehouseItemPhotoRepository, requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsForeignItem() {
        authenticate(personalUser());
        WarehousItem item = existingItem(User.builder().id(UUID.randomUUID()).build());
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemPhotoRepository, requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsItemFromPersonalContextWhenOrganizationContextIsUsed() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(existingItem(user)));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemPhotoRepository, requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsInvalidItemId() {
        authenticate(personalUser());

        InvalidUuidException exception = assertThrows(InvalidUuidException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        "not-a-uuid", null, KEYCLOAK_ID.toString()));

        assertEquals("Invalid UUID value for warehouseItemId: 'not-a-uuid'", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository,
                requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsAdministrator() {
        authenticate(adminUser());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository,
                requestItemRepository, dealRepository);
    }

    @Test
    void getSingleItemRejectsUnknownUser() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.getSingleWarehouseItem(
                        ITEM_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository,
                requestItemRepository, dealRepository);
    }

    // --- listing items -------------------------------------------------------

    @Test
    void listsPersonalItemsWithComputedEditAndDeleteFlags() {
        User user = personalUser();
        authenticate(user);
        UUID firstId = UUID.randomUUID();
        UUID secondId = UUID.randomUUID();
        WarehousItem first = existingItem(user, firstId);
        first.setTitle("Первый");
        WarehousItem second = existingItem(user, secondId);
        second.setTitle("Второй");
        when(warehouseItemRepository.findAllByOwnerUserIdAndDeletedAtIsNull(USER_ID))
                .thenReturn(List.of(first, second));
        when(warehouseItemRepository.hasActiveSell(firstId)).thenReturn(true);
        when(warehouseItemRepository.hasActiveSell(secondId)).thenReturn(false);
        when(warehouseItemRepository.hasActiveDeals(firstId)).thenReturn(false);
        when(warehouseItemRepository.hasActiveDeals(secondId)).thenReturn(true);

        List<WarehouseItemResponseDto> result =
                warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID.toString());

        assertEquals(2, result.size());
        assertEquals(firstId.toString(), result.get(0).getId());
        assertEquals("Первый", result.get(0).getTitle());
        assertTrue(result.get(0).getHasActiveSell());
        assertTrue(result.get(0).getCanEdit());
        assertFalse(result.get(0).getCanDelete());
        assertEquals(secondId.toString(), result.get(1).getId());
        assertEquals("Второй", result.get(1).getTitle());
        assertTrue(result.get(1).getHasActiveDeals());
        assertFalse(result.get(1).getCanEdit());
        assertTrue(result.get(1).getCanDelete());
        assertEquals("free", result.get(0).getUiStatus());
        assertEquals("free", result.get(1).getUiStatus());
        verify(warehouseItemRepository).findAllByOwnerUserIdAndDeletedAtIsNull(USER_ID);
        verify(warehouseItemRepository, never())
                .findAllByOwnerOrganizationIdAndDeletedAtIsNull(any(UUID.class));
    }

    @Test
    void returnsEmptyListWithoutLoadingRelatedData() {
        authenticate(personalUser());
        when(warehouseItemRepository.findAllByOwnerUserIdAndDeletedAtIsNull(USER_ID))
                .thenReturn(List.of());

        List<WarehouseItemResponseDto> result =
                warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID.toString());

        assertTrue(result.isEmpty());
        verifyNoInteractions(warehouseItemPhotoRepository, requestItemRepository, dealRepository);
    }

    @Test
    void listsOrganizationItemsInOrganizationContext() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(warehouseItemRepository.findAllByOwnerOrganizationIdAndDeletedAtIsNull(ORGANIZATION_ID))
                .thenReturn(List.of(existingOrganizationItem(organization, user)));

        List<WarehouseItemResponseDto> result = warehouseItemService.getWarehouseItems(
                ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertEquals(1, result.size());
        assertEquals(ORGANIZATION_ID.toString(), result.get(0).getOwnerOrganizationId());
        assertNull(result.get(0).getOwnerUserId());
    }

    @Test
    void listingItemsRejectsAdministrator() {
        authenticate(adminUser());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository,
                requestItemRepository, dealRepository);
    }

    @Test
    void listingItemsRejectsUnknownUser() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.getWarehouseItems(null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, warehouseItemPhotoRepository,
                requestItemRepository, dealRepository);
    }

    // --- updating an item ----------------------------------------------------

    @Test
    void updatesItemThroughPatchMapperAndFlushes() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setTitle("Кирпич");
        dto.setQuantity(new BigDecimal("5.00"));
        dto.setCondition("USED");
        dto.setUnit("PCS");
        dto.setLengthCm(200);
        doAnswer(invocation -> {
            WarehouseItemUpdateRequestDto source = invocation.getArgument(0);
            WarehousItem target = invocation.getArgument(1);
            target.setTitle(source.getTitle());
            target.setQuantity(source.getQuantity());
            target.setCondition(ItemCondition.fromString(source.getCondition()));
            target.setUnit(Unit.fromString(source.getUnit()));
            target.setLengthCm(source.getLengthCm());
            return null;
        }).when(warehouseItemPatchMapper).patch(dto, item);

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertEquals("Кирпич", result.getTitle());
        assertEquals(new BigDecimal("5.00"), result.getQuantity());
        assertEquals("USED", result.getCondition());
        assertEquals(Unit.PCS, result.getUnit());
        assertEquals(200, result.getLengthCm());
        assertTrue(item.getUpdatedAt().isAfter(UPDATED_AT));
        verify(warehouseItemPatchMapper).patch(dto, item);
        verify(warehouseItemRepository).flush();
    }

    @Test
    void clearsNullableFieldsWhenExplicitNullsAreSent() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setDescription(null);
        dto.setStorageConditions(null);

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertNull(item.getDescription());
        assertNull(item.getStorageConditions());
        assertNull(result.getDescription());
        assertNull(result.getStorageConditions());
        verify(warehouseItemRepository).flush();
    }

    @Test
    void keepsNullableFieldsWhenTheyAreAbsentFromThePatch() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setTitle("Кирпич");

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertEquals("Описание", item.getDescription());
        assertEquals("Сухое помещение", item.getStorageConditions());
        assertEquals("Описание", result.getDescription());
        assertEquals("Сухое помещение", result.getStorageConditions());
    }

    @Test
    void updatesCategoryAndSiteAfterValidatingBoth() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        int newCategoryId = 8;
        UUID newSiteId = UUID.randomUUID();
        Category newCategory = Category.builder().id(newCategoryId).name("Кирпич").build();
        Site newSite = Site.builder()
                .id(newSiteId)
                .ownerUser(user)
                .name("Новый склад")
                .addressText("Москва, ул. Ленина, 2")
                .isActive(true)
                .build();
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(categoryRepository.findById(newCategoryId)).thenReturn(Optional.of(newCategory));
        when(siteRepository.findById(newSiteId)).thenReturn(Optional.of(newSite));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setCategoryId(newCategoryId);
        dto.setSiteId(newSiteId.toString());

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertSame(newCategory, item.getCategory());
        assertSame(newSite, item.getSite());
        assertEquals(newCategoryId, result.getCategoryId());
        assertEquals(newSiteId.toString(), result.getSiteId());
        assertEquals("Новый склад", result.getSiteName());
    }

    @Test
    void updateRejectsItemWithActiveDeals() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(dealRepository.findAllDealsByWarehouseIdAndDealStatus(eq(ITEM_ID), anyList()))
                .thenReturn(List.of(Deal.builder().build()));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setTitle("Кирпич");

        ConflictException exception = assertThrows(ConflictException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        assertEquals("Нельзя изменить: по позиции есть активные сделки", exception.getMessage());
        assertEquals("Цемент", item.getTitle());
        verifyNoInteractions(warehouseItemPatchMapper, categoryRepository, siteRepository,
                warehouseItemPhotoRepository, warehousePhotoService);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void updateRejectsUnknownCategoryBeforeApplyingThePatch() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(categoryRepository.findById(999)).thenReturn(Optional.empty());

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setCategoryId(999);

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        assertEquals("Entity with name: Category with id: 999 not found", exception.getMessage());
        verifyNoInteractions(warehouseItemPatchMapper, siteRepository,
                warehouseItemPhotoRepository, warehousePhotoService);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void updateRejectsUnknownSiteBeforeApplyingThePatch() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        UUID missingSiteId = UUID.randomUUID();
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(siteRepository.findById(missingSiteId)).thenReturn(Optional.empty());

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setSiteId(missingSiteId.toString());

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        assertEquals("Entity with name: Site with id: " + missingSiteId + " not found",
                exception.getMessage());
        verifyNoInteractions(categoryRepository, warehouseItemPatchMapper,
                warehouseItemPhotoRepository, warehousePhotoService);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void updateRejectsInvalidSiteIdBeforeApplyingThePatch() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setSiteId("not-a-uuid");

        InvalidUuidException exception = assertThrows(InvalidUuidException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        assertEquals("Invalid UUID value for site_id: 'not-a-uuid'", exception.getMessage());
        verifyNoInteractions(siteRepository, categoryRepository, warehouseItemPatchMapper,
                warehouseItemPhotoRepository, warehousePhotoService);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void updateRejectsMissingItem() {
        authenticate(personalUser());
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        new WarehouseItemUpdateRequestDto(), KEYCLOAK_ID.toString(), null,
                        ITEM_ID.toString()));

        verifyNoInteractions(dealRepository, warehouseItemPatchMapper, categoryRepository,
                siteRepository, warehouseItemPhotoRepository, warehousePhotoService);
    }

    @Test
    void updateRejectsDeletedItem() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        item.setDeletedAt(UPDATED_AT);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        new WarehouseItemUpdateRequestDto(), KEYCLOAK_ID.toString(), null,
                        ITEM_ID.toString()));

        verifyNoInteractions(dealRepository, warehouseItemPatchMapper, categoryRepository,
                siteRepository, warehouseItemPhotoRepository, warehousePhotoService);
    }

    @Test
    void updateRejectsForeignItem() {
        authenticate(personalUser());
        WarehousItem item = existingItem(User.builder().id(UUID.randomUUID()).build());
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        new WarehouseItemUpdateRequestDto(), KEYCLOAK_ID.toString(), null,
                        ITEM_ID.toString()));

        verifyNoInteractions(dealRepository, warehouseItemPatchMapper, categoryRepository,
                siteRepository, warehouseItemPhotoRepository, warehousePhotoService);
    }

    @Test
    void updateRejectsAdministrator() {
        authenticate(adminUser());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        new WarehouseItemUpdateRequestDto(), KEYCLOAK_ID.toString(), null,
                        ITEM_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, dealRepository, warehouseItemPatchMapper);
    }

    @Test
    void updateRejectsUnknownUser() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        new WarehouseItemUpdateRequestDto(), KEYCLOAK_ID.toString(), null,
                        ITEM_ID.toString()));

        verifyNoInteractions(warehouseItemRepository, dealRepository, warehouseItemPatchMapper);
    }

    @Test
    void replacesPhotosDeletingOnlyObsoleteFiles() {
        String keptUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/kept.jpg";
        String obsoleteUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/obsolete.jpg";
        String newUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/new.jpg";
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        WarehouseItemPhoto kept = storedPhoto(UUID.randomUUID(), keptUrl, 0, item);
        WarehouseItemPhoto obsolete = storedPhoto(UUID.randomUUID(), obsoleteUrl, 1, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        stubPhotoReplacement(List.of(kept, obsolete));
        stubPhotosExist(keptUrl, newUrl);
        when(warehousePhotoService.resolveObjectName(obsoleteUrl))
                .thenReturn(extractObjectName(obsoleteUrl));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(newUrl, 0), photo(keptUrl, 1)));

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertEquals(List.of(newUrl, keptUrl),
                result.getPhotos().stream().map(photo -> photo.getUrl()).toList());
        assertEquals(List.of((short) 0, (short) 1),
                result.getPhotos().stream().map(photo -> photo.getSortOrder()).toList());
        assertNotNull(result.getPhotos().get(0).getId());
        verify(warehouseItemPhotoRepository).deleteAllInBatch(List.of(kept, obsolete));
        verify(warehouseItemPhotoRepository, times(2)).findAllByItemId(ITEM_ID);
        verify(warehousePhotoService).removeFile(obsoleteUrl);
        verify(warehousePhotoService, never()).removeFile(keptUrl);
        verify(warehousePhotoService, never()).removeFile(newUrl);
        verify(warehouseItemRepository).flush();
    }

    @Test
    void addsPhotosWhenItemDidNotHaveAny() {
        String newUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/new.jpg";
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        stubPhotoReplacement(List.of());
        stubPhotosExist(newUrl);

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(newUrl, 0)));

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertEquals(1, result.getPhotos().size());
        assertEquals(newUrl, result.getPhotos().get(0).getUrl());
        verify(warehouseItemPhotoRepository, never()).deleteAllInBatch(anyList());
        verify(warehousePhotoService, never()).removeFile(any());
    }

    @Test
    void leavesPhotosUntouchedWhenPatchDoesNotContainThem() {
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        WarehouseItemPhoto existingPhoto = storedPhoto(UUID.randomUUID(), PHOTO_URL, 0, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(warehouseItemPhotoRepository.findAllByItemId(ITEM_ID))
                .thenReturn(List.of(existingPhoto));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setTitle("Кирпич");

        WarehouseItemResponseDto result = warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

        assertEquals(1, result.getPhotos().size());
        assertEquals(PHOTO_URL, result.getPhotos().get(0).getUrl());
        verify(warehouseItemPhotoRepository, never()).saveAll(anyList());
        verify(warehouseItemPhotoRepository, never()).deleteAllInBatch(anyList());
        verifyNoInteractions(warehousePhotoService);
    }

    @Test
    void updateRejectsDuplicatePhotoUrlsBeforeReplacingPhotos() {
        String duplicateUrl = PHOTO_URL;
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(duplicateUrl, 0), photo(duplicateUrl, 1)));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> warehouseItemService.updateWarehouseItem(
                        dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        assertEquals("URL фотографий должны быть уникальными", exception.getMessage());
        verifyNoInteractions(warehouseItemPhotoRepository, warehousePhotoService);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void updateRemovesObsoletePhotoFilesOnlyAfterCommit() {
        String obsoleteUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/obsolete.jpg";
        String newUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/new.jpg";
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        WarehouseItemPhoto obsolete = storedPhoto(UUID.randomUUID(), obsoleteUrl, 0, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        stubPhotoReplacement(List.of(obsolete));
        stubPhotosExist(newUrl);
        when(warehousePhotoService.resolveObjectName(obsoleteUrl))
                .thenReturn(extractObjectName(obsoleteUrl));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(newUrl, 0)));

        TransactionSynchronizationManager.initSynchronization();
        try {
            warehouseItemService.updateWarehouseItem(
                    dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

            verify(warehousePhotoService, never()).removeFile(obsoleteUrl);
            List<TransactionSynchronization> synchronizations =
                    TransactionSynchronizationManager.getSynchronizations();
            assertEquals(1, synchronizations.size());
            synchronizations.forEach(TransactionSynchronization::afterCommit);
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }

        verify(warehousePhotoService).removeFile(obsoleteUrl);
    }

    @Test
    void updateSwallowsFileRemovalFailuresAfterCommit() {
        String obsoleteUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/obsolete.jpg";
        String newUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/new.jpg";
        User user = personalUser();
        authenticate(user);
        WarehousItem item = existingItem(user);
        WarehouseItemPhoto obsolete = storedPhoto(UUID.randomUUID(), obsoleteUrl, 0, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        stubPhotoReplacement(List.of(obsolete));
        stubPhotosExist(newUrl);
        when(warehousePhotoService.resolveObjectName(obsoleteUrl))
                .thenReturn(extractObjectName(obsoleteUrl));
        doThrow(new RuntimeException("minio is down")).when(warehousePhotoService).removeFile(obsoleteUrl);

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(newUrl, 0)));

        TransactionSynchronizationManager.initSynchronization();
        try {
            assertDoesNotThrow(() -> warehouseItemService.updateWarehouseItem(
                    dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

            List<TransactionSynchronization> synchronizations =
                    TransactionSynchronizationManager.getSynchronizations();
            assertEquals(1, synchronizations.size());
            assertDoesNotThrow(() -> synchronizations.forEach(TransactionSynchronization::afterCommit));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }

        verify(warehousePhotoService).removeFile(obsoleteUrl);
    }

    // --- status resolution ---------------------------------------------------

    @Test
    void resolvesFreeForMissingOrEmptyRequestItems() {
        assertEquals(UiStatus.FREE, warehouseItemService.resolveStatus(null));
        assertEquals(UiStatus.FREE, warehouseItemService.resolveStatus(List.of()));
    }

    @Test
    void resolvesFreeWhenThereIsNoActiveSellRequestItem() {
        List<RequestItem> items = List.of(
                requestItem(RequestKind.BUY, RequestStatus.ACTIVE, requestWithDeadline()),
                requestItem(RequestKind.SELL, RequestStatus.FULFILLED, requestWithDeadline()),
                requestItem(RequestKind.SELL, RequestStatus.CANCELLED, requestWithDeadline()));

        assertEquals(UiStatus.FREE, warehouseItemService.resolveStatus(items));
    }

    @Test
    void resolvesInLotForActiveSellWithoutDeadline() {
        assertEquals(UiStatus.IN_LOT, warehouseItemService.resolveStatus(
                List.of(requestItem(RequestKind.SELL, RequestStatus.ACTIVE, null))));
        assertEquals(UiStatus.IN_LOT, warehouseItemService.resolveStatus(
                List.of(requestItem(RequestKind.SELL, RequestStatus.ACTIVE,
                        Request.builder().build()))));
    }

    @Test
    void resolvesInRemovalWhenAnyActiveSellHasDeadline() {
        assertEquals(UiStatus.IN_REMOVAL, warehouseItemService.resolveStatus(
                List.of(requestItem(RequestKind.SELL, RequestStatus.ACTIVE, requestWithDeadline()))));

        assertEquals(UiStatus.IN_REMOVAL, warehouseItemService.resolveStatus(List.of(
                requestItem(RequestKind.SELL, RequestStatus.ACTIVE, Request.builder().build()),
                requestItem(RequestKind.SELL, RequestStatus.ACTIVE, requestWithDeadline()))));
    }

    // --- extra soft delete coverage -----------------------------------------

    @Test
    void softDeleteWorksInOrganizationContext() {
        User user = personalUser();
        Organization organization = organization();
        authenticate(user);
        when(organizationRepository.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        WarehousItem item = existingOrganizationItem(organization, user);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));

        WarehouseItemResponseDto result = warehouseItemService.softDelete(
                ITEM_ID.toString(), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString());

        assertNotNull(item.getDeletedAt());
        assertEquals(ORGANIZATION_ID.toString(), result.getOwnerOrganizationId());
        assertFalse(result.getCanEdit());
        assertFalse(result.getCanDelete());
        verify(warehouseItemRepository).flush();
        verifyNoInteractions(warehousePhotoService);
    }

    @Test
    void softDeleteRejectsInvalidItemId() {
        authenticate(personalUser());

        InvalidUuidException exception = assertThrows(InvalidUuidException.class,
                () -> warehouseItemService.softDelete(
                        "not-a-uuid", KEYCLOAK_ID.toString(), null));

        assertEquals("Invalid UUID value for warehouseItemId: 'not-a-uuid'", exception.getMessage());
        verifyNoInteractions(warehouseItemRepository, dealRepository, warehouseItemPhotoRepository);
    }

    @Test
    void softDeleteRejectsAdministrator() {
        authenticate(adminUser());

        assertThrows(ForbiddenException.class,
                () -> warehouseItemService.softDelete(
                        ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(warehouseItemRepository, dealRepository, warehouseItemPhotoRepository);
    }

    @Test
    void softDeleteRejectsUnknownUser() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> warehouseItemService.softDelete(
                        ITEM_ID.toString(), KEYCLOAK_ID.toString(), null));

        verifyNoInteractions(warehouseItemRepository, dealRepository, warehouseItemPhotoRepository);
    }

    @Test
    void patchWithForeignPhotoInBodyIsRejectedWithoutDeletingIt() {
        UUID userAId = UUID.randomUUID();
        String foreignPhotoUrl = BUCKET_PREFIX + "products/user/" + userAId + "/foreign.jpg";

        User userB = personalUser();
        authenticate(userB);
        WarehousItem item = existingItem(userB);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        when(warehousePhotoService.fileExists(foreignPhotoUrl)).thenReturn(true);
        when(warehousePhotoService.resolveObjectName(foreignPhotoUrl))
                .thenReturn("products/user/" + userAId + "/foreign.jpg");

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(foreignPhotoUrl, 0)));

        assertThrows(ForbiddenException.class, () -> warehouseItemService.updateWarehouseItem(
                dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString()));

        verify(warehouseItemPhotoRepository, never()).deleteAllInBatch(anyList());
        verify(warehouseItemPhotoRepository, never()).saveAll(anyList());
        verify(warehousePhotoService, never()).removeFile(foreignPhotoUrl);
        verify(warehouseItemRepository, never()).flush();
    }

    @Test
    void patchReplacingLeakedForeignPhotoDoesNotDeleteUserAFileAfterCommit() {
        UUID userAId = UUID.randomUUID();
        String leakedPhotoUrl = BUCKET_PREFIX + "products/user/" + userAId + "/leaked.jpg";
        String userBPhotoUrl = BUCKET_PREFIX + "products/user/" + USER_ID + "/mine.jpg";

        User userB = personalUser();
        authenticate(userB);
        WarehousItem item = existingItem(userB);
        WarehouseItemPhoto leakedPhoto = storedPhoto(UUID.randomUUID(), leakedPhotoUrl, 0, item);
        when(warehouseItemRepository.findById(ITEM_ID)).thenReturn(Optional.of(item));
        stubPhotoReplacement(List.of(leakedPhoto));
        stubPhotosExist(userBPhotoUrl);
        when(warehousePhotoService.resolveObjectName(leakedPhotoUrl))
                .thenReturn(extractObjectName(leakedPhotoUrl));

        WarehouseItemUpdateRequestDto dto = new WarehouseItemUpdateRequestDto();
        dto.setPhotos(List.of(photo(userBPhotoUrl, 0)));

        TransactionSynchronizationManager.initSynchronization();
        try {
            warehouseItemService.updateWarehouseItem(
                    dto, KEYCLOAK_ID.toString(), null, ITEM_ID.toString());

            List<TransactionSynchronization> syncs =
                    TransactionSynchronizationManager.getSynchronizations();
            assertEquals(0, syncs.size());
            syncs.forEach(TransactionSynchronization::afterCommit);
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }

        verify(warehousePhotoService, never()).removeFile(leakedPhotoUrl);
    }

    // --- fixtures ------------------------------------------------------------

    private static WarehousItem existingItem(User owner) {
        return existingItem(owner, ITEM_ID);
    }

    private static WarehousItem existingItem(User owner, UUID itemId) {
        return baseItem(itemId, owner)
                .ownerUser(owner)
                .site(siteOwnedBy(owner))
                .build();
    }

    private static WarehousItem existingOrganizationItem(Organization organization, User creator) {
        return baseItem(ITEM_ID, creator)
                .ownerOrganization(organization)
                .site(siteOwnedBy(organization))
                .build();
    }

    private static WarehousItem.WarehousItemBuilder baseItem(UUID itemId, User creator) {
        return WarehousItem.builder()
                .id(itemId)
                .createdBy(creator)
                .category(leafCategory())
                .title("Цемент")
                .description("Описание")
                .condition(ItemCondition.NEW)
                .quantity(new BigDecimal("10.00"))
                .unit(Unit.KG)
                .lengthCm(100)
                .widthCm(50)
                .heightCm(30)
                .weightPerUnitKg(new BigDecimal("25.500"))
                .volumePerUnitM3(new BigDecimal("0.1500"))
                .storageConditions("Сухое помещение")
                .loadingRequired(true)
                .unloadingRequired(false)
                .createdAt(CREATED_AT)
                .updatedAt(UPDATED_AT);
    }

    private static WarehouseItemPhoto storedPhoto(UUID id, String url, int sortOrder, WarehousItem item) {
        return WarehouseItemPhoto.builder()
                .id(id)
                .item(item)
                .url(url)
                .sortOrder((short) sortOrder)
                .build();
    }

    private static RequestItem requestItem(RequestKind kind, RequestStatus status, Request request) {
        return RequestItem.builder()
                .kind(kind)
                .requestStatus(status)
                .request(request)
                .build();
    }

    private static Request requestWithDeadline() {
        return Request.builder().deadlineAt(UPDATED_AT).build();
    }

    private void stubPhotoReplacement(List<WarehouseItemPhoto> initialPhotos) {
        List<WarehouseItemPhoto> currentPhotos = new ArrayList<>(initialPhotos);
        when(warehouseItemPhotoRepository.findAllByItemId(ITEM_ID))
                .thenAnswer(invocation -> new ArrayList<>(currentPhotos));
        when(warehouseItemPhotoRepository.saveAll(anyList())).thenAnswer(invocation -> {
            List<WarehouseItemPhoto> savedPhotos = invocation.getArgument(0);
            savedPhotos.forEach(savedPhoto -> savedPhoto.setId(UUID.randomUUID()));
            currentPhotos.clear();
            currentPhotos.addAll(savedPhotos);
            return savedPhotos;
        });
    }

    private void authenticate(User user) {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
    }

    private void stubPhotosExist(String... urls) {
        for (String url : urls) {
            when(warehousePhotoService.fileExists(url)).thenReturn(true);
            when(warehousePhotoService.resolveObjectName(url))
                    .thenReturn(extractObjectName(url));
        }
    }

    private static String extractObjectName(String url) {
        int idx = url.indexOf(BUCKET_PREFIX);
        return idx >= 0 ? url.substring(idx + BUCKET_PREFIX.length()) : url;
    }

    private void stubPersistedItem() {
        when(warehouseItemRepository.saveAndFlush(any(WarehousItem.class))).thenAnswer(invocation -> {
            WarehousItem item = invocation.getArgument(0);
            item.setId(ITEM_ID);
            item.setCreatedAt(CREATED_AT);
            item.setUpdatedAt(UPDATED_AT);
            return item;
        });
    }

    private void stubPersistedPhotos() {
        when(warehouseItemPhotoRepository.saveAll(anyList())).thenAnswer(invocation -> {
            List<WarehouseItemPhoto> photos = invocation.getArgument(0);
            photos.forEach(savedPhoto -> savedPhoto.setId(UUID.randomUUID()));
            return photos;
        });
    }

    private WarehousItem captureSavedItem() {
        ArgumentCaptor<WarehousItem> captor = ArgumentCaptor.forClass(WarehousItem.class);
        verify(warehouseItemRepository).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    @SuppressWarnings("unchecked")
    private List<WarehouseItemPhoto> captureSavedPhotos() {
        ArgumentCaptor<List<WarehouseItemPhoto>> captor = ArgumentCaptor.forClass(List.class);
        verify(warehouseItemPhotoRepository).saveAll(captor.capture());
        return captor.getValue();
    }

    private static User personalUser() {
        return User.builder()
                .id(USER_ID)
                .keycloakId(KEYCLOAK_ID)
                .build();
    }

    private static User adminUser() {
        return User.builder()
                .id(USER_ID)
                .keycloakId(KEYCLOAK_ID)
                .isAdmin(true)
                .build();
    }

    private static Organization organization() {
        return Organization.builder()
                .id(ORGANIZATION_ID)
                .name("ООО Стройка")
                .build();
    }

    private static Site siteOwnedBy(User owner) {
        return Site.builder()
                .id(SITE_ID)
                .ownerUser(owner)
                .name("Склад")
                .addressText("Москва, ул. Ленина, 1")
                .isActive(true)
                .build();
    }

    private static Site siteOwnedBy(Organization owner) {
        return Site.builder()
                .id(SITE_ID)
                .ownerOrganization(owner)
                .name("Склад")
                .addressText("Москва, ул. Ленина, 1")
                .isActive(true)
                .build();
    }

    private static Category leafCategory() {
        return Category.builder()
                .id(CATEGORY_ID)
                .name("Стройматериалы")
                .build();
    }

    private static WarehouseItemPhotoRequestDto photo(String url, int sortOrder) {
        return WarehouseItemPhotoRequestDto.builder()
                .url(url)
                .sortOrder((short) sortOrder)
                .build();
    }

    private static WarehouseItemRequestDto request(WarehouseItemPhotoRequestDto... photos) {
        return WarehouseItemRequestDto.builder()
                .categoryId(CATEGORY_ID)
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
                .siteId(SITE_ID.toString())
                .storageConditions("Сухое помещение")
                .loadingRequired(true)
                .unloadingRequired(false)
                .photos(List.of(photos))
                .build();
    }
}
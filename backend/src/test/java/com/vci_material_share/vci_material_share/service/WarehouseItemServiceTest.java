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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.InvalidEnumValueException;
import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.Category;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;
import com.vci_material_share.vci_material_share.domain.enum_custom.ItemCondition;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemPhotoRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemRequestDto;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemResponseDto;
import com.vci_material_share.vci_material_share.repository.CategoryRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.SiteRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemPhotoRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

@ExtendWith(MockitoExtension.class)
class WarehouseItemServiceTest {

    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID KEYCLOAK_ID = UUID.randomUUID();
    private static final UUID ORGANIZATION_ID = UUID.randomUUID();
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final UUID ITEM_ID = UUID.randomUUID();
    private static final Integer CATEGORY_ID = 7;
    private static final String PHOTO_URL =
            "http://minio.local/vci-material-share/products/user/1/photo.jpg";
    private static final OffsetDateTime CREATED_AT =
            OffsetDateTime.of(2026, 1, 1, 10, 0, 0, 0, ZoneOffset.UTC);
    private static final OffsetDateTime UPDATED_AT =
            OffsetDateTime.of(2026, 1, 2, 11, 30, 0, 0, ZoneOffset.UTC);

    @Mock
    private SiteRepository siteRepository;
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

    private WarehouseItemService warehouseItemService;

    @BeforeEach
    void setUp() {
        UserAccessValidator userAccessValidator = new UserAccessValidator(
                userRepository,
                organizationRepository,
                organizationMemberRepository);
        warehouseItemService = new WarehouseItemService(
                siteRepository,
                categoryRepository,
                userAccessValidator,
                warehousePhotoService,
                warehouseItemRepository,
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
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(organization)));
        when(categoryRepository.findById(CATEGORY_ID)).thenReturn(Optional.of(leafCategory()));
        stubPersistedItem();
        stubPersistedPhotos();

        WarehouseItemResponseDto result = warehouseItemService.createNewWarehouseItem(
                request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString());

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
        String secondUrl = "http://minio.local/vci-material-share/products/user/1/second.jpg";
        String thirdUrl = "http://minio.local/vci-material-share/products/user/1/third.jpg";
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
        String secondUrl = "http://minio.local/vci-material-share/products/user/1/second.jpg";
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
        stubPhotosExist(PHOTO_URL);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(siteOwnedBy(user)));

        assertThrows(BusinessException.class,
                () -> warehouseItemService.createNewWarehouseItem(
                        request(photo(PHOTO_URL, 0)), KEYCLOAK_ID.toString(), ORGANIZATION_ID.toString()));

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

    // --- fixtures ------------------------------------------------------------

    private void authenticate(User user) {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
    }

    private void stubPhotosExist(String... urls) {
        for (String url : urls) {
            when(warehousePhotoService.fileExists(url)).thenReturn(true);
        }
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

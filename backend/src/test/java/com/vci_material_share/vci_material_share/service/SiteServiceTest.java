package com.vci_material_share.vci_material_share.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.PrecisionModel;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.dto.site.Location;
import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.mapper.SiteMapper;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.SiteRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;

@ExtendWith(MockitoExtension.class)
class SiteServiceTest {
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID KEYCLOAK_ID = UUID.randomUUID();
    private static final UUID ORGANIZATION_ID = UUID.randomUUID();
    private static final List<DealStatus> ACTIVE_DEAL_STATUSES =
            List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    private static final String NO_ACCESS_MESSAGE = "Нет доступа";

    @Mock
    private SiteRepository siteRepository;
    @Mock
    private OrganizationRepository organizationRepositery;
    @Mock
    private UserRepository userRepository;
    @Mock
    private WarehouseItemRepository warehousItemRepository;
    @Mock
    private OrganizationMemberRepository organizationMemberRepository;
    @Mock
    private SiteMapper siteMapper;

    private SiteService siteService;

    @BeforeEach
    void setUp() {
        UserAccessValidator userAccessValidator = new UserAccessValidator(
                userRepository,
                organizationRepositery,
                organizationMemberRepository);
        siteService = new SiteService(
                siteRepository,
                warehousItemRepository,
                new GeometryFactory(new PrecisionModel(), 4326),
                siteMapper,
                userAccessValidator);
    }

    @Test
    void createSiteWithOrganizationLoadsOwnerAndSavesMappedSite() {
        SiteRequestDto request = siteRequest();
        Organization organization = organization();
        User user = personalUser();
        Site site = new Site();
        Site savedSite = new Site();
        SiteResponseDto expected = new SiteResponseDto();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(siteMapper.toEntity(request, organization, user)).thenReturn(site);
        when(siteRepository.saveAndFlush(site)).thenReturn(savedSite);
        when(siteMapper.mapToDto(savedSite, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertNotNull(site.getUpdatedAt());
        verify(siteMapper).toEntity(request, organization, user);
        verify(siteMapper).mapToDto(savedSite, 0L, false);
        verify(organizationMemberRepository).existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
        verifyNoInteractions(warehousItemRepository);
    }

    @Test
    void createSiteWithoutOrganizationUsesAuthenticatedUser() {
        SiteRequestDto request = siteRequest();
        User user = personalUser();
        Site site = new Site();
        Site savedSite = new Site();
        SiteResponseDto expected = new SiteResponseDto();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(siteMapper.toEntity(request, null, user)).thenReturn(site);
        when(siteRepository.saveAndFlush(site)).thenReturn(savedSite);
        when(siteMapper.mapToDto(savedSite, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.createSite(request, null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(siteMapper).toEntity(request, null, user);
        verify(siteMapper).mapToDto(savedSite, 0L, false);
        verifyNoInteractions(organizationRepositery, warehousItemRepository);
    }

    @Test
    void createSiteWithInvalidOrganizationIdFailsBeforeRepositoryAccess() {
        SiteRequestDto request = siteRequest();

        assertThrows(InvalidUuidException.class,
                () -> siteService.createSite(request, "not-a-uuid", KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationRepositery, userRepository, siteRepository, siteMapper);
    }

    @Test
    void createSiteWithUnknownOrganizationIsForbidden() {
        SiteRequestDto request = siteRequest();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.empty());

        ForbiddenException exception = assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        assertEquals(NO_ACCESS_MESSAGE, exception.getMessage());
        verifyNoInteractions(siteRepository, siteMapper, warehousItemRepository);
    }

    @Test
    void createSiteForOrganizationRejectsNonMemberBeforeMappingOrSaving() {
        SiteRequestDto request = siteRequest();
        User user = personalUser();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        ForbiddenException exception = assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        assertEquals(NO_ACCESS_MESSAGE, exception.getMessage());
        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void createSiteWithoutOrganizationAndUnknownUserFailsBeforeMapping() {
        SiteRequestDto request = siteRequest();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> siteService.createSite(request, null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationRepositery, siteRepository, siteMapper);
    }

    @Test
    void createSiteRejectsBlockedUser() {
        SiteRequestDto request = siteRequest();
        User blocked = User.builder()
                .id(USER_ID)
                .keycloakId(KEYCLOAK_ID)
                .blockedAt(OffsetDateTime.now())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(blocked));

        ForbiddenException exception = assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, null, KEYCLOAK_ID.toString()));

        assertEquals(NO_ACCESS_MESSAGE, exception.getMessage());
        verifyNoInteractions(organizationRepositery, siteRepository, siteMapper);
    }

    @Test
    void createSiteRejectsBlockedOrganization() {
        SiteRequestDto request = siteRequest();
        Organization blocked = Organization.builder()
                .id(ORGANIZATION_ID)
                .blockedAt(OffsetDateTime.now())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(blocked));

        assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
        verify(organizationMemberRepository, never())
                .existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
    }

    @Test
    void createSiteRejectsAdministrator() {
        SiteRequestDto request = siteRequest();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(adminUser()));

        ForbiddenException exception = assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, null, KEYCLOAK_ID.toString()));

        assertEquals(NO_ACCESS_MESSAGE, exception.getMessage());
        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void getSiteByIdReturnsSiteForItsOwner() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(organizationMemberRepository, never())
                .existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
    }

    @Test
    void getSiteByIdMapsPositionsCountAndActiveDealStatsForTheSite() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        stubStats(4L, true);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 4L, true)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(warehousItemRepository).countBySiteIdAndDeletedAtIsNull(SITE_ID);
        verify(siteRepository).existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES);
    }

    @Test
    void getSiteByIdTreatsBlankOrganizationHeaderAsPersonalContext() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), " ", KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verifyNoInteractions(organizationRepositery, organizationMemberRepository);
    }

    @Test
    void getSiteByIdReturnsOrganizationSiteForMember() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(organization())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(
                SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(organizationMemberRepository).existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
    }

    @Test
    void getSiteByIdAllowsAdministratorToReadForeignSite() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(UUID.randomUUID()).build())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(adminUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verifyNoInteractions(organizationRepositery, organizationMemberRepository);
    }

    @Test
    void getSiteByIdHidesOrganizationSiteInPersonalContext() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(organization())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        assertEquals("Площадка не найдена", exception.getMessage());
        verifyNoInteractions(organizationMemberRepository, siteMapper, warehousItemRepository);
    }

    @Test
    void getSiteByIdHidesPersonalSiteInOrganizationContext() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteMapper, warehousItemRepository);
    }

    @Test
    void getSiteByIdHidesSiteOfAnotherOrganizationInContext() {
        UUID anotherOrganizationId = UUID.randomUUID();
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(anotherOrganizationId).build())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteMapper, warehousItemRepository);
    }

    @Test
    void getSiteByIdRejectsNonMemberOfContextOrganization() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void getSiteByIdRejectsBlockedUser() {
        User blocked = User.builder()
                .id(USER_ID)
                .keycloakId(KEYCLOAK_ID)
                .blockedAt(OffsetDateTime.now())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(blocked));

        assertThrows(ForbiddenException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void getSiteByIdRejectsSiteWithoutOwner() {
        Site site = Site.builder().id(SITE_ID).build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationMemberRepository, siteMapper);
    }

    @Test
    void getSiteByIdWithUnknownSiteReturnsNotFound() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.empty());

        NotFoundException exception = assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        assertEquals("Площадка не найдена", exception.getMessage());
        verifyNoInteractions(siteMapper, warehousItemRepository);
    }

    @Test
    void updateSiteChangesDetailsAndCoordinatesForOwner() {
        Site site = ownedSite();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name("Updated site")
                .addressText("New address")
                .location(location(37.62, 55.75))
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.updateSiteById(
                SITE_ID.toString(), request, null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertEquals("Updated site", site.getName());
        assertEquals("New address", site.getAddressText());
        assertEquals(37.62, site.getLocation().getX());
        assertEquals(55.75, site.getLocation().getY());
        assertEquals(4326, site.getLocation().getSRID());
        assertNotNull(site.getUpdatedAt());
        verify(siteRepository).saveAndFlush(site);
    }

    @Test
    void updateSiteChangesOnlyProvidedName() {
        Site site = ownedSite();
        site.setLocation(point(10.0, 20.0));
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name("Updated site")
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.updateSiteById(
                SITE_ID.toString(), request, null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertEquals("Updated site", site.getName());
        assertEquals("Address", site.getAddressText());
        assertEquals(10.0, site.getLocation().getX());
        assertEquals(20.0, site.getLocation().getY());
    }

    @Test
    void updateSiteChangesOnlyProvidedLocation() {
        Site site = ownedSite();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(location(37.62, 55.75))
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.updateSiteById(
                SITE_ID.toString(), request, null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertEquals("Site", site.getName());
        assertEquals("Address", site.getAddressText());
        assertEquals(37.62, site.getLocation().getX());
        assertEquals(55.75, site.getLocation().getY());
        assertNotNull(site.getUpdatedAt());
    }

    @Test
    void updateSiteRejectsLocationChangeWhenSiteHasActiveDeals() {
        Site site = ownedSite();
        site.setLocation(point(10.0, 20.0));
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(location(37.62, 55.75))
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES)).thenReturn(true);

        ConflictException exception = assertThrows(ConflictException.class,
                () -> siteService.updateSiteById(
                        SITE_ID.toString(), request, null, KEYCLOAK_ID.toString()));

        assertEquals("Точку нельзя изменить: по позициям площадки есть активные сделки",
                exception.getMessage());
        assertEquals(10.0, site.getLocation().getX());
        assertEquals(20.0, site.getLocation().getY());
        verify(siteRepository, never()).saveAndFlush(site);
        verifyNoInteractions(siteMapper);
    }

    @Test
    void updateSiteAllowsUnchangedLocationWhenSiteHasActiveDeals() {
        Site site = ownedSite();
        site.setLocation(point(10.0, 20.0));
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(location(10.0, 20.0))
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES)).thenReturn(true);
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        when(warehousItemRepository.countBySiteIdAndDeletedAtIsNull(SITE_ID)).thenReturn(0L);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, true)).thenReturn(expected);

        SiteResponseDto result = siteService.updateSiteById(
                SITE_ID.toString(), request, null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(siteRepository).saveAndFlush(site);
    }

    @Test
    void updateSiteRejectsIncompleteLocationWithoutSaving() {
        Site site = ownedSite();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(Location.builder()
                        .lat(55.75)
                        .build())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> siteService.updateSiteById(
                        SITE_ID.toString(), request, null, KEYCLOAK_ID.toString()));

        assertEquals("Укажите корректную точку на карте", exception.getMessage());
        verify(siteRepository, never()).saveAndFlush(site);
    }

    @Test
    void updateSiteWithEmptyPatchKeepsExistingValues() {
        Site site = ownedSite();
        site.setLocation(point(30.0, 40.0));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.updateSiteById(
                SITE_ID.toString(), new UpdateSiteRequestDto(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertEquals("Site", site.getName());
        assertEquals("Address", site.getAddressText());
        assertEquals(30.0, site.getLocation().getX());
        assertEquals(40.0, site.getLocation().getY());
    }

    @Test
    void updateSiteRejectsIsActiveFieldFromBody() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .isActive(false)
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> siteService.updateSiteById(
                        SITE_ID.toString(), request, null, KEYCLOAK_ID.toString()));

        assertEquals("Статус меняется отдельным действием", exception.getMessage());
        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void updateSiteRejectsOwnerFieldsFromBody() {
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .ownerUserId(UUID.randomUUID().toString())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));

        BusinessException exception = assertThrows(BusinessException.class,
                () -> siteService.updateSiteById(
                        SITE_ID.toString(), request, null, KEYCLOAK_ID.toString()));

        assertEquals("Владельца площадки изменить нельзя", exception.getMessage());
        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void updateSiteRejectsNonMemberWithoutSaving() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.updateSiteById(SITE_ID.toString(), new UpdateSiteRequestDto(),
                        ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void updateSiteRejectsAdministrator() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(adminUser()));

        assertThrows(ForbiddenException.class,
                () -> siteService.updateSiteById(SITE_ID.toString(), new UpdateSiteRequestDto(),
                        null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void deleteSiteSoftDeletesSiteForOwnerAndReturnsUpdatedSite() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubStats(0L, false);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.deleteSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertFalse(site.isActive());
        assertNotNull(site.getUpdatedAt());
        verify(siteRepository).saveAndFlush(site);
        verify(siteRepository, never()).delete(site);
    }

    @Test
    void deleteSiteRejectsSiteWithActiveDeals() {
        Site site = ownedSite();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES)).thenReturn(true);

        ConflictException exception = assertThrows(ConflictException.class,
                () -> siteService.deleteSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        assertEquals("Нельзя деактивировать: по позициям площадки есть активные сделки",
                exception.getMessage());
        assertTrue(site.isActive());
        verify(siteRepository, never()).saveAndFlush(site);
    }

    @Test
    void deleteSiteRejectsNonMemberWithoutSaving() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(organization())
                .isActive(true)
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization()));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.deleteSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        assertTrue(site.isActive());
        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void deleteSiteRejectsAdministrator() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(adminUser()));

        assertThrows(ForbiddenException.class,
                () -> siteService.deleteSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    @Test
    void activateSiteReactivatesSiteEvenWithActiveDeals() {
        Site site = ownedSite();
        site.setActive(false);
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES)).thenReturn(true);
        when(warehousItemRepository.countBySiteIdAndDeletedAtIsNull(SITE_ID)).thenReturn(0L);
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        SiteResponseDto expected = new SiteResponseDto();
        when(siteMapper.mapToDto(site, 0L, true)).thenReturn(expected);

        SiteResponseDto result = siteService.activateSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        assertTrue(site.isActive());
        assertNotNull(site.getUpdatedAt());
        verify(siteRepository).saveAndFlush(site);
    }

    @Test
    void activateSiteHidesForeignSite() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(organization())
                .build();
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(personalUser()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));

        assertThrows(NotFoundException.class,
                () -> siteService.activateSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verify(siteRepository, never()).saveAndFlush(site);
    }

    @Test
    void activateSiteRejectsAdministrator() {
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(adminUser()));

        assertThrows(ForbiddenException.class,
                () -> siteService.activateSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteRepository, siteMapper);
    }

    private void stubStats(long positionsCount, boolean hasActiveDeals) {
        when(warehousItemRepository.countBySiteIdAndDeletedAtIsNull(SITE_ID)).thenReturn(positionsCount);
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES))
                .thenReturn(hasActiveDeals);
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
        return Organization.builder().id(ORGANIZATION_ID).build();
    }

    private static SiteRequestDto siteRequest() {
        return SiteRequestDto.builder()
                .name("Site")
                .addressText("Address")
                .location(location(37.62, 55.75))
                .build();
    }

    private static Location location(double lon, double lat) {
        return Location.builder()
                .lon(lon)
                .lat(lat)
                .build();
    }

    private static org.locationtech.jts.geom.Point point(double lon, double lat) {
        return new GeometryFactory(new PrecisionModel(), 4326)
                .createPoint(new Coordinate(lon, lat));
    }

    private static Site ownedSite() {
        return Site.builder()
                .id(SITE_ID)
                .ownerUser(User.builder().id(USER_ID).build())
                .name("Site")
                .addressText("Address")
                .isActive(true)
                .build();
    }
}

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
import com.vci_material_share.vci_material_share.common.exception.InvalidUuidException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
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
import com.vci_material_share.vci_material_share.repository.WarehousItemRepository;

@ExtendWith(MockitoExtension.class)
class SiteServiceTest {
    private static final UUID SITE_ID = UUID.randomUUID();
    private static final UUID USER_ID = UUID.randomUUID();
    private static final UUID KEYCLOAK_ID = UUID.randomUUID();
    private static final UUID ORGANIZATION_ID = UUID.randomUUID();
    private static final List<DealStatus> ACTIVE_DEAL_STATUSES =
            List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    @Mock
    private SiteRepository siteRepository;
    @Mock
    private OrganizationRepository organizationRepositery;
    @Mock
    private UserRepository userRepository;
    @Mock
    private WarehousItemRepository warehousItemRepository;
    @Mock
    private OrganizationMemberRepository organizationMemberRepository;
    @Mock
    private SiteMapper siteMapper;

    private SiteService siteService;

    @BeforeEach
    void setUp() {
        siteService = new SiteService(
                siteRepository,
                userRepository,
                organizationRepositery,
                warehousItemRepository,
                organizationMemberRepository,
                new GeometryFactory(new PrecisionModel(), 4326),
                siteMapper);
    }

    @Test
    void createSiteWithOrganizationLoadsOwnerAndSavesMappedSite() {
        SiteRequestDto request = siteRequest();
        Organization organization = Organization.builder().id(ORGANIZATION_ID).build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        Site site = new Site();
        Site savedSite = new Site();
        SiteResponseDto expected = new SiteResponseDto();
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        when(siteMapper.toEntity(request, organization, user)).thenReturn(site);
        when(siteRepository.saveAndFlush(site)).thenReturn(savedSite);
        when(siteMapper.mapToDto(savedSite, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(siteMapper).toEntity(request, organization, user);
        verify(siteMapper).mapToDto(savedSite, 0L, false);
        verifyNoInteractions(warehousItemRepository);
        verify(organizationRepositery).findById(ORGANIZATION_ID);
        verify(organizationMemberRepository).existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
    }

    @Test
    void createSiteWithoutOrganizationUsesAuthenticatedUser() {
        SiteRequestDto request = siteRequest();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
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
        verifyNoInteractions(warehousItemRepository);
        verify(organizationRepositery, never()).findById(ORGANIZATION_ID);
    }

    @Test
    void createSiteWithInvalidOrganizationIdFailsBeforeRepositoryAccess() {
        SiteRequestDto request = siteRequest();

        assertThrows(InvalidUuidException.class,
                () -> siteService.createSite(request, "not-a-uuid", KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationRepositery, userRepository, siteRepository, siteMapper);
    }

    @Test
    void createSiteWithUnknownOrganizationFailsBeforeMapping() {
        SiteRequestDto request = siteRequest();
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(userRepository, siteRepository, siteMapper);
    }

    @Test
    void createSiteForOrganizationRejectsNonMemberBeforeMappingOrSaving() {
        SiteRequestDto request = siteRequest();
        Organization organization = Organization.builder().id(ORGANIZATION_ID).build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID)).thenReturn(Optional.of(organization));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.createSite(request, ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verify(organizationMemberRepository).existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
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
    void getSiteByIdReturnsSiteForItsOwner() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        stubPersonalStats(0L, false);
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(organizationMemberRepository, never())
                .existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
    }

    @Test
    void getSiteByIdMapsWarehousePositionAndActiveDealStats() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        stubPersonalStats(4L, true);
        when(siteMapper.mapToDto(site, 4L, true)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(warehousItemRepository)
                .countActiveByOwnerUserOrOwnerOrganization(USER_ID, null);
        verify(siteRepository).existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES);
        verify(siteMapper).mapToDto(site, 4L, true);
    }

    @Test
    void getSiteByIdTreatsBlankOrganizationHeaderAsPersonalContext() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        stubPersonalStats(0L, false);
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(SITE_ID.toString(), " ", KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verifyNoInteractions(organizationRepositery, organizationMemberRepository);
    }

    @Test
    void getSiteByIdReturnsOrganizationSiteForMember() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(ORGANIZATION_ID).build())
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        SiteResponseDto expected = new SiteResponseDto();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);
        stubOrganizationStats(ORGANIZATION_ID, 0L, false);
        when(siteMapper.mapToDto(site, 0L, false)).thenReturn(expected);

        SiteResponseDto result = siteService.getSiteById(
                SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString());

        assertSame(expected, result);
        verify(organizationMemberRepository).existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID);
        verify(warehousItemRepository)
                .countActiveByOwnerUserOrOwnerOrganization(null, ORGANIZATION_ID);
    }

    @Test
    void getSiteByIdHidesOrganizationSiteInPersonalContext() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(ORGANIZATION_ID).build())
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationMemberRepository, siteMapper);
    }

    @Test
    void getSiteByIdHidesPersonalSiteInOrganizationContext() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteMapper);
    }

    @Test
    void getSiteByIdHidesSiteOfAnotherOrganizationInContext() {
        UUID anotherOrganizationId = UUID.randomUUID();
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(anotherOrganizationId).build())
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(true);

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteMapper);
    }

    @Test
    void getSiteByIdRejectsNonMemberOfContextOrganization() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(ORGANIZATION_ID).build())
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.getSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verifyNoInteractions(siteMapper);
    }

    @Test
    void getSiteByIdRejectsSiteWithoutOwner() {
        Site site = Site.builder().id(SITE_ID).build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(organizationMemberRepository, siteMapper);
    }

    @Test
    void updateSiteChangesDetailsAndCoordinatesForOwner() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name("Updated site")
                .addressText("New address")
                .location(Location.builder()
                        .lon(37.62)
                        .lat(55.75)
                        .build())
                .build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubPersonalStats(0L, false);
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
        site.setLocation(new GeometryFactory(new PrecisionModel(), 4326)
                .createPoint(new Coordinate(10.0, 20.0)));
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .name("Updated site")
                .build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubPersonalStats(0L, false);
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
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(Location.builder()
                        .lon(37.62)
                        .lat(55.75)
                        .build())
                .build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubPersonalStats(0L, false);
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
    void updateSiteRejectsIncompleteLocationWithoutSaving() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        UpdateSiteRequestDto request = UpdateSiteRequestDto.builder()
                .location(Location.builder()
                        .lat(55.75)
                        .build())
                .build();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));

        assertThrows(BusinessException.class,
                () -> siteService.updateSiteById(
                        SITE_ID.toString(), request, null, KEYCLOAK_ID.toString()));

        verify(siteRepository, never()).saveAndFlush(site);
    }

    @Test
    void updateSiteWithEmptyPatchKeepsExistingValues() {
        Site site = ownedSite();
        site.setLocation(new GeometryFactory(new PrecisionModel(), 4326)
                .createPoint(new Coordinate(30.0, 40.0)));
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        SiteResponseDto expected = new SiteResponseDto();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(siteRepository.saveAndFlush(site)).thenReturn(site);
        stubPersonalStats(0L, false);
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
    void deleteSiteSoftDeletesSiteForOwner() {
        Site site = ownedSite();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));

        siteService.deleteSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString());

        assertFalse(site.isActive());
        assertNotNull(site.getUpdatedAt());
        verify(siteRepository).save(site);
        verify(siteRepository, never()).delete(site);
    }

    @Test
    void updateSiteRejectsNonMemberWithoutSaving() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(ORGANIZATION_ID).build())
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.updateSiteById(SITE_ID.toString(), new UpdateSiteRequestDto(),
                        ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        verify(siteRepository, never()).saveAndFlush(site);
    }

    @Test
    void deleteSiteRejectsNonMemberWithoutSaving() {
        Site site = Site.builder()
                .id(SITE_ID)
                .ownerOrganization(Organization.builder().id(ORGANIZATION_ID).build())
                .isActive(true)
                .build();
        User user = User.builder().id(USER_ID).keycloakId(KEYCLOAK_ID).build();
        when(organizationRepositery.findById(ORGANIZATION_ID))
                .thenReturn(Optional.of(Organization.builder().id(ORGANIZATION_ID).build()));
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.of(site));
        when(userRepository.findByKeycloakId(KEYCLOAK_ID)).thenReturn(Optional.of(user));
        when(organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(ORGANIZATION_ID, USER_ID))
                .thenReturn(false);

        assertThrows(ForbiddenException.class,
                () -> siteService.deleteSiteById(
                        SITE_ID.toString(), ORGANIZATION_ID.toString(), KEYCLOAK_ID.toString()));

        assertTrue(site.isActive());
        verify(siteRepository, never()).save(site);
    }

    @Test
    void getSiteByIdWithUnknownSiteFailsBeforeUserLookup() {
        when(siteRepository.findById(SITE_ID)).thenReturn(Optional.empty());

        assertThrows(NotFoundException.class,
                () -> siteService.getSiteById(SITE_ID.toString(), null, KEYCLOAK_ID.toString()));

        verifyNoInteractions(userRepository, organizationMemberRepository, siteMapper);
    }

    private void stubPersonalStats(long positionCount, boolean hasActiveDeals) {
        when(warehousItemRepository.countActiveByOwnerUserOrOwnerOrganization(USER_ID, null))
                .thenReturn(positionCount);
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES))
                .thenReturn(hasActiveDeals);
    }

    private void stubOrganizationStats(UUID organizationId, long positionCount, boolean hasActiveDeals) {
        when(warehousItemRepository.countActiveByOwnerUserOrOwnerOrganization(null, organizationId))
                .thenReturn(positionCount);
        when(siteRepository.existsActiveDealsBySiteId(SITE_ID, ACTIVE_DEAL_STATUSES))
                .thenReturn(hasActiveDeals);
    }

    private static SiteRequestDto siteRequest() {
        return SiteRequestDto.builder()
                .name("Site")
                .addressText("Address")
                .location(Location.builder()
                        .lon(37.62)
                        .lat(55.75)
                        .build())
                .build();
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

package com.vci_material_share.vci_material_share.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.dto.site.Location;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.mapper.SiteMapper;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.SiteRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.repository.WarehousItemRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SiteService {

    private static final List<DealStatus> ACTIVE_DEAL_STATUSES =
            List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    private final SiteRepository siteRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepositery;
    private final WarehousItemRepository warehousItemRepository;
    private final OrganizationMemberRepository organizationMemberRepository;
    private final GeometryFactory geometryFactory;
    private final SiteMapper siteMapper;

    @Transactional
    public SiteResponseDto createSite(SiteRequestDto dto, String organizationId, String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        Site site = siteMapper.toEntity(dto, context.getOrganization(), context.getUser());
        Site saved = siteRepository.saveAndFlush(site);
        return siteMapper.mapToDto(saved, 0L, false);
    }

    @Transactional(readOnly = true)
    public SiteResponseDto getSiteById(String siteId, String organizationId, String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        SiteContextDto context = resolveContext(organizationId, keycloakId);
        if (!isSiteInContext(site, context)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        return mapWithStats(site);
    }

    @Transactional
    public SiteResponseDto updateSiteById(String siteId, UpdateSiteRequestDto dto, String organizationId,
            String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        SiteContextDto context = resolveContext(organizationId, keycloakId);
        if (!isSiteInContext(site, context)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        if (dto.getName() != null) {
            site.setName(dto.getName());
        }
        if (dto.getAddressText() != null) {
            site.setAddressText(dto.getAddressText());
        }
        if (dto.getLocation() != null) {
            Location location = dto.getLocation();
            if (location.getLon() == null || location.getLat() == null) {
                throw new BusinessException("Укажите корректную точку на карте");
            }
            site.setLocation(geometryFactory.createPoint(
                    new Coordinate(location.getLon(), location.getLat())));
        }

        site.setUpdatedAt(OffsetDateTime.now());
        Site saved = siteRepository.saveAndFlush(site);
        return mapWithStats(saved);
    }

    @Transactional
    public void deleteSiteById(String siteId, String organizationId, String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        SiteContextDto context = resolveContext(organizationId, keycloakId);
        if (!isSiteInContext(site, context)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        site.setActive(false);
        site.setUpdatedAt(OffsetDateTime.now());
        siteRepository.save(site);
    }

    private SiteResponseDto mapWithStats(Site site) {
        UUID ownerUserId = site.getOwnerUser() != null ? site.getOwnerUser().getId() : null;
        UUID ownerOrgId  = site.getOwnerOrganization() != null ? site.getOwnerOrganization().getId() : null;

        long positionCount = warehousItemRepository
                .countActiveByOwnerUserOrOwnerOrganization(ownerUserId, ownerOrgId);

        boolean hasActiveDeals = siteRepository
                .existsActiveDealsBySiteId(site.getId(), ACTIVE_DEAL_STATUSES);

        return siteMapper.mapToDto(site, positionCount, hasActiveDeals);
    }

    private SiteContextDto resolveContext(String organizationId, String keycloakId) {
        if (organizationId == null || organizationId.isBlank()) {
            return new SiteContextDto(null, loadUser(keycloakId));
        }

        UUID parsedOrganizationId = UuidUtils.parseUuid(organizationId, "organizationId");
        Organization organization = organizationRepositery.findById(parsedOrganizationId)
                .orElseThrow(() -> new NotFoundException(Organization.class.getSimpleName(), organizationId));
        User user = loadUser(keycloakId);
        if (!organizationMemberRepository
                .existsByIdOrganizationIdAndIdUserId(parsedOrganizationId, user.getId())) {
            throw new ForbiddenException("Пользователь не является участником организации");
        }
        return new SiteContextDto(organization, user);
    }

    private User loadUser(String keycloakId) {
        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        return userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));
    }

    private boolean isSiteInContext(Site site, SiteContextDto context) {
        if (context.getOrganization() != null) {
            return site.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(site.getOwnerOrganization().getId());
        }
        return site.getOwnerUser() != null
                && context.getUser().getId().equals(site.getOwnerUser().getId());
    }
}
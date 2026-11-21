package com.vci_material_share.vci_material_share.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.vci_material_share.vci_material_share.dto.site.*;
import com.vci_material_share.vci_material_share.input_enums.SiteSortRequested;
import com.vci_material_share.vci_material_share.input_enums.SiteStatusRequested;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.Point;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.mapper.SiteMapper;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.SiteRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import com.vci_material_share.vci_material_share.repository.WarehouseItemRepository;
import com.vci_material_share.vci_material_share.specification.SiteSpecification;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SiteService {

    private static final List<DealStatus> ACTIVE_DEAL_STATUSES =
            List.of(DealStatus.PROPOSED, DealStatus.REQUESTED, DealStatus.CONFIRMED);

    private static final String NO_ACCESS_MESSAGE = "Нет доступа";
    private static final String SITE_NOT_FOUND_MESSAGE = "Площадка не найдена";
    private static final String INVALID_POINT_MESSAGE = "Укажите корректную точку на карте";
    private static final String INACTIVE_STATUS_MESSAGE = "Статус меняется отдельным действием";
    private static final String OWNER_IMMUTABLE_MESSAGE = "Владельца площадки изменить нельзя";
    private static final String LOCATION_LOCKED_MESSAGE =
            "Точку нельзя изменить: по позициям площадки есть активные сделки";
    private static final String DEACTIVATION_FORBIDDEN_MESSAGE =
            "Нельзя деактивировать: по позициям площадки есть активные сделки";

    private final SiteRepository siteRepository;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepositery;
    private final WarehouseItemRepository warehousItemRepository;
    private final OrganizationMemberRepository organizationMemberRepository;
    private final GeometryFactory geometryFactory;
    private final SiteMapper siteMapper;

    @Transactional
    public SiteResponseDto createSite(SiteRequestDto dto, String organizationId, String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        requireNotAdmin(context.getUser());

        Site site = siteMapper.toEntity(dto, context.getOrganization(), context.getUser());
        site.setUpdatedAt(OffsetDateTime.now());
        Site saved = siteRepository.saveAndFlush(site);
        return siteMapper.mapToDto(saved, 0L, false);
    }

    @Transactional(readOnly = true)
    public SiteResponseDto getSiteById(String siteId, String organizationId, String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        Site site = findSite(siteId);

        if (!context.getUser().isAdmin() && !isSiteInContext(site, context)) {
            throw siteNotFound();
        }

        return mapWithStats(site);
    }

    @Transactional
    public SiteResponseDto updateSiteById(String siteId, UpdateSiteRequestDto dto, String organizationId,
            String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        requireNotAdmin(context.getUser());
        rejectImmutableFields(dto);

        Site site = findSiteInContext(siteId, context);

        if (dto.getName() != null) {
            site.setName(dto.getName());
        }
        if (dto.getAddressText() != null) {
            site.setAddressText(dto.getAddressText());
        }
        if (dto.getLocation() != null) {
            applyLocation(site, dto.getLocation());
        }

        site.setUpdatedAt(OffsetDateTime.now());
        Site saved = siteRepository.saveAndFlush(site);
        return mapWithStats(saved);
    }

    @Transactional
    public SiteResponseDto deleteSiteById(String siteId, String organizationId, String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        requireNotAdmin(context.getUser());

        Site site = findSiteInContext(siteId, context);
        if (hasActiveDeals(site.getId())) {
            throw new ConflictException(DEACTIVATION_FORBIDDEN_MESSAGE);
        }

        site.setActive(false);
        site.setUpdatedAt(OffsetDateTime.now());
        Site saved = siteRepository.saveAndFlush(site);
        return mapWithStats(saved);
    }

    @Transactional
    public SiteResponseDto activateSiteById(String siteId, String organizationId, String keycloakId) {
        SiteContextDto context = resolveContext(organizationId, keycloakId);
        requireNotAdmin(context.getUser());

        Site site = findSiteInContext(siteId, context);

        site.setActive(true);
        site.setUpdatedAt(OffsetDateTime.now());
        Site saved = siteRepository.saveAndFlush(site);
        return mapWithStats(saved);
    }

    private void applyLocation(Site site, Location location) {
        if (location.getLat() == null || location.getLon() == null) {
            throw new BusinessException(INVALID_POINT_MESSAGE);
        }

        boolean locationChanged = isLocationChanged(site, location);
        if (locationChanged && hasActiveDeals(site.getId())) {
            throw new ConflictException(LOCATION_LOCKED_MESSAGE);
        }

        site.setLocation(geometryFactory.createPoint(
                new Coordinate(location.getLon(), location.getLat())));
    }

    private boolean isLocationChanged(Site site, Location location) {
        Point current = site.getLocation();
        return current == null
                || Double.compare(current.getY(), location.getLat()) != 0
                || Double.compare(current.getX(), location.getLon()) != 0;
    }

    private void rejectImmutableFields(UpdateSiteRequestDto dto) {
        if (dto.getIsActive() != null) {
            throw new BusinessException(INACTIVE_STATUS_MESSAGE);
        }
        if (dto.getOwnerUserId() != null || dto.getOwnerOrganizationId() != null) {
            throw new BusinessException(OWNER_IMMUTABLE_MESSAGE);
        }
    }

    private SiteResponseDto mapWithStats(Site site) {
        long positionsCount = warehousItemRepository
                .countBySiteIdAndDeletedAtIsNull(site.getId());

        return siteMapper.mapToDto(site, positionsCount, hasActiveDeals(site.getId()));
    }

    private boolean hasActiveDeals(UUID siteId) {
        return siteRepository.existsActiveDealsBySiteId(siteId, ACTIVE_DEAL_STATUSES);
    }

    private Site findSiteInContext(String siteId, SiteContextDto context) {
        Site site = findSite(siteId);
        if (!isSiteInContext(site, context)) {
            throw siteNotFound();
        }
        return site;
    }

    private Site findSite(String siteId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        return siteRepository.findById(parsedSiteId)
                .orElseThrow(this::siteNotFound);
    }

    private SiteContextDto resolveContext(String organizationId, String keycloakId) {
        if (organizationId == null || organizationId.isBlank()) {
            return new SiteContextDto(null, loadActiveUser(keycloakId));
        }

        UUID parsedOrganizationId = UuidUtils.parseUuid(organizationId, "organizationId");
        User user = loadActiveUser(keycloakId);

        Organization organization = organizationRepositery.findById(parsedOrganizationId)
                .orElseThrow(() -> new ForbiddenException(NO_ACCESS_MESSAGE));
        if (organization.getBlockedAt() != null) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        if (!organizationMemberRepository
                .existsByIdOrganizationIdAndIdUserId(parsedOrganizationId, user.getId())) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }

        return new SiteContextDto(organization, user);
    }

    private User loadActiveUser(String keycloakId) {
        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));
        if (user.getBlockedAt() != null) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        return user;
    }

    private void requireNotAdmin(User user) {
        if (user.isAdmin()) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
    }

    private boolean isSiteInContext(Site site, SiteContextDto context) {
        if (context.getOrganization() != null) {
            return site.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(site.getOwnerOrganization().getId());
        }
        return site.getOwnerUser() != null
                && context.getUser().getId().equals(site.getOwnerUser().getId());
    }

    private NotFoundException siteNotFound() {
        return new NotFoundException(SITE_NOT_FOUND_MESSAGE);
    }

    @Transactional(readOnly = true)
    public SiteItemsCountsDto getSites(SiteStatusRequested status, String q,
                                       SiteSortRequested sort,
                                       String organizationId, String keycloakId) {

        SiteContextDto context = resolveContext(organizationId, keycloakId);
        requireNotAdmin(context.getUser());

        Specification<Site> specs = SiteSpecification.filter(context, status, q);
        Sort sortOrder = toSort(sort);

        List<Site> sites = siteRepository.findAll(specs, sortOrder);
        List<SiteResponseDto> items = sites.stream().map(this::mapWithStats).toList();

        Integer all = sites.size();
        Integer active = (int)siteRepository.count(SiteSpecification.filter(context, SiteStatusRequested.ACTIVE, null));
        Integer inactive = all - active;

        return new SiteItemsCountsDto(items, new CountsDto(all, active, inactive));
    }

    private Sort toSort(SiteSortRequested sort) {
        SiteSortRequested effective = (sort == null) ? SiteSortRequested.ACTIVE_FIRST : sort;
        return switch (effective) {
            case ACTIVE_FIRST -> Sort.by(
                    Sort.Order.desc("isActive"),
                    Sort.Order.desc("createdAt"),
                    Sort.Order.asc("id"));
            case NAME_ASC -> Sort.by(
                    Sort.Order.asc("name").ignoreCase(),
                    Sort.Order.asc("id"));
            case CREATED_DESC -> Sort.by(
                    Sort.Order.desc("createdAt"),
                    Sort.Order.asc("id"));
        };
    }
}

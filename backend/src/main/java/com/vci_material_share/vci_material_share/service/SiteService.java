package com.vci_material_share.vci_material_share.service;

import java.util.UUID;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;
import com.vci_material_share.vci_material_share.dto.site.UpdateSiteRequestDto;
import com.vci_material_share.vci_material_share.mapper.SiteMapper;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepositery;
import com.vci_material_share.vci_material_share.repository.SiteRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class SiteService {
    private final SiteRepository siteRepository;
    private final OrganizationRepositery organizationRepositery;
    private final UserRepository userRepository;
    private final OrganizationMemberRepository organizationMemberRepository;
    private final SiteMapper siteMapper;
    private final GeometryFactory geometryFactory;

    @Transactional
    public SiteResponseDto createSite(SiteRequestDto dto, String keycloakId) {
        Organization org = null;
        User user = null;

        if (dto.getOwnerOrganizationId() != null) {
            UUID orgId = UuidUtils.parseUuid(dto.getOwnerOrganizationId(), "ownerOrganizationId");
            org = organizationRepositery.findById(orgId)
                    .orElseThrow(() -> new NotFoundException(Organization.class.getSimpleName(),
                            dto.getOwnerOrganizationId()));
            UUID keycloakUuid = UuidUtils.parseUuid(keycloakId, "keycloakId");
            user = userRepository.findByKeycloakId(keycloakUuid)
                    .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));
            if (!organizationMemberRepository.existsByIdOrganizationIdAndIdUserId(orgId, user.getId())) {
                throw new ForbiddenException("Пользователь не является участником организации");
            }
        } else {
            UUID keycloakUuid = UuidUtils.parseUuid(keycloakId, "keycloakId");
            user = userRepository.findByKeycloakId(keycloakUuid)
                    .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));
        }
        Site site = siteMapper.toEntity(dto, org, org == null ? user : null);
        return siteMapper.mapToDto(siteRepository.saveAndFlush(site));
    }

    @Transactional(readOnly = true)
    public SiteResponseDto getSiteById(String siteId, String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));

        if (!isUserOwnsOrMemberOfSiteOwner(site, user)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        return siteMapper.mapToDto(site);
    }

    @Transactional
    public SiteResponseDto updateSiteById(String siteId, UpdateSiteRequestDto dto, String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));

        if (!isUserOwnsOrMemberOfSiteOwner(site, user)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        site.setName(dto.getName());
        site.setAddressText(dto.getAddressText());
        site.setLocation(geometryFactory.createPoint(new Coordinate(dto.getLongitude(), dto.getLatitude())));
        return siteMapper.mapToDto(siteRepository.saveAndFlush(site));
    }

    @Transactional
    public void deleteSiteById(String siteId, String keycloakId) {
        UUID parsedSiteId = UuidUtils.parseUuid(siteId, "siteId");
        Site site = siteRepository.findById(parsedSiteId).orElseThrow(
                () -> new NotFoundException(Site.class.getSimpleName(), siteId));

        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> new NotFoundException(User.class.getSimpleName(), keycloakId));

        if (!isUserOwnsOrMemberOfSiteOwner(site, user)) {
            throw new NotFoundException(Site.class.getSimpleName(), siteId);
        }

        site.setActive(false);
        siteRepository.save(site);
    }

    private boolean isUserOwnsOrMemberOfSiteOwner(Site site, User user) {
        if (site.getOwnerUser() != null) {
            return site.getOwnerUser().getId().equals(user.getId());
        }
        if (site.getOwnerOrganization() != null) {
            UUID orgId = site.getOwnerOrganization().getId();
            return organizationMemberRepository
                    .existsByIdOrganizationIdAndIdUserId(orgId, user.getId());
        }
        return false;
    }
}

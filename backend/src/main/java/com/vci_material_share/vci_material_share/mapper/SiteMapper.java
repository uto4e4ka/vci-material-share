package com.vci_material_share.vci_material_share.mapper;

import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.springframework.stereotype.Component;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.site.Location;
import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;

import lombok.RequiredArgsConstructor;

@Component
@RequiredArgsConstructor
public class SiteMapper {
    private final GeometryFactory geometryFactory;

    public Site toEntity(SiteRequestDto dto, Organization org, User user) {
        Site.SiteBuilder siteBuilder = Site.builder();

        if (org != null) {
            siteBuilder.ownerOrganization(org);
        } else {
            siteBuilder.ownerUser(user);
        }
        siteBuilder
                .name(dto.getName())
                .addressText(dto.getAddressText())
                .location(geometryFactory
                        .createPoint(new Coordinate(dto.getLocation().getLon(), dto.getLocation().getLat())));

        return siteBuilder.build();
    }

    public SiteResponseDto mapToDto(Site site, long warehouseItemCount, boolean hasActiveDeals) {
        return SiteResponseDto.builder()
                .id(site.getId().toString())
                .ownerUserId(site.getOwnerUser() != null ? site.getOwnerUser().getId().toString() : null)
                .ownerOrganizationId(
                        site.getOwnerOrganization() != null ? site.getOwnerOrganization().getId().toString() : null)
                .name(site.getName())
                .addressText(site.getAddressText())
                .location(Location.builder()
                        .lat(site.getLocation().getY())
                        .lon(site.getLocation().getX())
                        .build())
                .isActive(site.isActive())
                .createdAt(site.getCreatedAt().toString())
                .updateAt(site.getUpdatedAt().toString())
                .positionCount(warehouseItemCount)
                .hasActiveDeals(hasActiveDeals)
                .build();
    }
}

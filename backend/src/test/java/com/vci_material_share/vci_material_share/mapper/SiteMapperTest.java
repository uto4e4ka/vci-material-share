package com.vci_material_share.vci_material_share.mapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.PrecisionModel;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.site.Location;
import com.vci_material_share.vci_material_share.dto.site.SiteRequestDto;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;

class SiteMapperTest {
    private final SiteMapper siteMapper = new SiteMapper(new GeometryFactory(new PrecisionModel(), 4326));

    @Test
    void mapsOrganizationOwnedSiteWithoutUserOwner() {
        UUID siteId = UUID.randomUUID();
        UUID organizationId = UUID.randomUUID();
        OffsetDateTime createdAt = OffsetDateTime.now();
        Site site = Site.builder()
                .id(siteId)
                .ownerOrganization(Organization.builder().id(organizationId).build())
                .name("Organization warehouse")
                .addressText("Example address")
                .isActive(true)
                .createdAt(createdAt)
                .build();

        SiteResponseDto response = siteMapper.mapToDto(site);

        assertNull(response.getOwnerUserId());
        assertEquals(organizationId.toString(), response.getOwnerOrganizationId());
        assertEquals(siteId.toString(), response.getId());
        assertEquals("Organization warehouse", response.getName());
        assertEquals("Example address", response.getAddressText());
        assertTrue(response.isActive());
        assertEquals(createdAt.toString(), response.getCreatedAt());
    }

    @Test
    void mapsCreateRequestWithLocationToEntity() {
        User user = User.builder().id(UUID.randomUUID()).build();
        SiteRequestDto request = SiteRequestDto.builder()
                .name("Warehouse")
                .addressText("Example address")
                .location(Location.builder()
                        .lon(37.62)
                        .lat(55.75)
                        .build())
                .build();

        Site site = siteMapper.toEntity(request, null, user);

        assertEquals("Warehouse", site.getName());
        assertEquals("Example address", site.getAddressText());
        assertEquals(37.62, site.getLocation().getX());
        assertEquals(55.75, site.getLocation().getY());
        assertEquals(4326, site.getLocation().getSRID());
        assertSame(user, site.getOwnerUser());
        assertNull(site.getOwnerOrganization());
    }
}

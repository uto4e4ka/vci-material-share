package com.vci_material_share.vci_material_share.mapper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.OffsetDateTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.PrecisionModel;

import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.Site;
import com.vci_material_share.vci_material_share.dto.site.SiteResponseDto;

class SiteMapperTest {
    private final SiteMapper siteMapper = new SiteMapper(new GeometryFactory(new PrecisionModel(), 4326));

    @Test
    void mapsOrganizationOwnedSiteWithoutUserOwner() {
        UUID organizationId = UUID.randomUUID();
        Site site = Site.builder()
                .id(UUID.randomUUID())
                .ownerOrganization(Organization.builder().id(organizationId).build())
                .name("Organization warehouse")
                .addressText("Example address")
                .isActive(true)
                .createdAt(OffsetDateTime.now())
                .build();

        SiteResponseDto response = siteMapper.mapToDto(site);

        assertNull(response.getOwnerUserId());
        assertEquals(organizationId.toString(), response.getOwnerOrganizationId());
    }
}

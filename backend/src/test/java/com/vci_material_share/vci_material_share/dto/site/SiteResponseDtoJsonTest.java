package com.vci_material_share.vci_material_share.dto.site;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

class SiteResponseDtoJsonTest {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void serializesDocumentedFieldNames() throws Exception {
        SiteResponseDto dto = SiteResponseDto.builder()
                .id("8ae3b184-43da-44e1-a35e-e39bb6b081e4")
                .ownerUserId("77c9c674-47c7-4200-a3c1-3d35dc005871")
                .ownerOrganizationId(null)
                .name("Склад на Ленина")
                .addressText("Москва, ул. Ленина, 1")
                .location(Location.builder().lat(55.75).lon(37.62).build())
                .active(true)
                .createdAt("2026-10-27T16:53:01Z")
                .updateAt("2026-10-27T16:53:01Z")
                .positionCount(0L)
                .hasActiveDeals(false)
                .build();

        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));

        assertTrue(json.has("is_active"));
        assertFalse(json.has("active"));
        assertTrue(json.get("is_active").asBoolean());

        assertTrue(json.has("positions_count"));
        assertFalse(json.has("position_count"));
        assertEquals(0, json.get("positions_count").asInt());

        assertTrue(json.has("has_active_deals"));
        assertTrue(json.has("owner_user_id"));
        assertTrue(json.has("owner_org_id"));
        assertTrue(json.has("address_text"));
        assertTrue(json.has("created_at"));
        assertTrue(json.has("updated_at"));
        assertNull(json.get("owner_org_id").textValue());
        assertEquals(55.75, json.get("location").get("lat").asDouble());
    }

    @Test
    void updateRequestReadsImmutableFieldsForExplicitRejection() throws Exception {
        UpdateSiteRequestDto dto = objectMapper.readValue(
                "{\"is_active\": false, \"owner_user_id\": \"owner-id\"}",
                UpdateSiteRequestDto.class);

        assertEquals(Boolean.FALSE, dto.getIsActive());
        assertEquals("owner-id", dto.getOwnerUserId());
        assertNull(dto.getOwnerOrganizationId());
    }
}

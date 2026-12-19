package com.vci_material_share.vci_material_share.dto.request;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

class RequestResponseDtoJsonTest {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void lotDoesNotExposeRemovalDates() throws Exception {
        RequestResponseDto lot = response(SaleType.LOT);

        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(lot));

        assertFalse(json.has("deadline_at"));
        assertFalse(json.has("desired_date"));
        assertFalse(json.has("desired_time"));
    }

    @Test
    void removalSerializesDates() throws Exception {
        RequestResponseDto removal = response(SaleType.REMOVAL);
        removal.setDeadlineAt("2026-12-05T15:00:00Z");
        removal.setDesiredDate("2026-12-01");
        removal.setDesiredTime("10:00");

        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(removal));

        assertEquals("2026-12-05T15:00:00Z", json.get("deadline_at").textValue());
        assertEquals("2026-12-01", json.get("desired_date").textValue());
        assertEquals("10:00", json.get("desired_time").textValue());
    }

    private RequestResponseDto response(SaleType saleType) {
        return RequestResponseDto.builder()
                .id(UUID.randomUUID())
                .kind(RequestKind.SELL)
                .status(RequestStatus.ACTIVE)
                .saleType(saleType)
                .pickupAvailable(true)
                .deliveryAvailable(false)
                .hasDeals(false)
                .hasActiveDeals(false)
                .items(List.of())
                .build();
    }
}

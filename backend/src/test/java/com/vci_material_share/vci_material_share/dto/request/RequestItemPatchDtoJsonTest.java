package com.vci_material_share.vci_material_share.dto.request;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.ObjectMapper;

/**
 * PATCH продажи принимает только цену и минимальную партию строки.
 * Даты и остальные поля должны доходить до сервиса, чтобы он вернул
 * документированный 400, а не ошибку десериализации Jackson.
 */
class RequestItemPatchDtoJsonTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void allowedFieldsAreNotTreatedAsForbidden() throws Exception {
        RequestItemPatchDto dto = objectMapper.readValue("""
                {
                  "id": "3f2a9c10-5b7e-4c1d-9a2e-0d6b8f1a7c34",
                  "price_per_unit": 350.25,
                  "min_quantity": 5
                }
                """, RequestItemPatchDto.class);

        assertEquals("3f2a9c10-5b7e-4c1d-9a2e-0d6b8f1a7c34", dto.getId().toString());
        assertFalse(dto.hasDateFields());
        assertFalse(dto.hasForbiddenFields());
    }

    @Test
    void dateFieldsAreCapturedAsDates() throws Exception {
        RequestItemPatchDto dto = objectMapper.readValue("""
                {
                  "id": "3f2a9c10-5b7e-4c1d-9a2e-0d6b8f1a7c34",
                  "price_per_unit": 350.25,
                  "deadline_at": "2026-12-05T18:00:00+03:00",
                  "desired_date": "2026-12-01",
                  "desired_time": "10:00"
                }
                """, RequestItemPatchDto.class);

        assertTrue(dto.hasDateFields());
    }

    @Test
    void explicitNullDateIsStillRejected() throws Exception {
        RequestItemPatchDto dto = objectMapper.readValue("""
                {
                  "id": "3f2a9c10-5b7e-4c1d-9a2e-0d6b8f1a7c34",
                  "deadline_at": null
                }
                """, RequestItemPatchDto.class);

        assertTrue(dto.hasDateFields());
    }

    @Test
    void forbiddenFieldsAreCaptured() throws Exception {
        for (String field : new String[] {
                "kind", "status", "owner_user_id", "owner_org_id",
                "created_by", "comment", "warehouse_item_id"}) {
            RequestItemPatchDto dto = objectMapper.readValue("""
                    {
                      "id": "3f2a9c10-5b7e-4c1d-9a2e-0d6b8f1a7c34",
                      "%s": "value"
                    }
                    """.formatted(field), RequestItemPatchDto.class);

            assertTrue(dto.hasForbiddenFields(), field);
            assertFalse(dto.hasDateFields(), field);
        }
    }
}

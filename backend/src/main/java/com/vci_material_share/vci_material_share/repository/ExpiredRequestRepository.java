package com.vci_material_share.vci_material_share.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public class ExpiredRequestRepository {

    private final JdbcTemplate jdbcTemplate;

    public ExpiredRequestRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<UUID> expireOverduePurchases() {
        return jdbcTemplate.query("""
                UPDATE requests SET status='expired', updated_at=now()
                WHERE kind='buy' AND status='active' AND deadline_at<=now() RETURNING id
                """, (rs, row) -> rs.getObject("id", UUID.class));
    }

    /**
     * Переводит просроченные sell-заявки active -> expired.
     * Каскад request_items.request_status выполняется БД через FK ON UPDATE CASCADE.
     * Идемпотентно: status = 'active' в WHERE исключает повторное изменение.
     */
    public List<UUID> expireOverdueSellRequests() {
        String sql = """
                UPDATE requests
                SET status = 'expired'::request_status,
                    updated_at = NOW()
                WHERE kind = 'sell'::request_kind
                  AND status = 'active'::request_status
                  AND deadline_at IS NOT NULL
                  AND deadline_at <= NOW()
                RETURNING id
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> rs.getObject("id", UUID.class));
    }
}

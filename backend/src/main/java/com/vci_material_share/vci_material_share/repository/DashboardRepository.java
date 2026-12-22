package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.dto.DashboardDto.*;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;

import static com.vci_material_share.vci_material_share.repository.DealQueryRepository.*;

@Repository
@RequiredArgsConstructor
public class DashboardRepository {
    private final JdbcClient db;

    public Summary summary(OwnerContext owner) {
        return db.sql("""
                SELECT *, (SELECT count(*) FROM organization_members WHERE user_id=:actor) AS organisations_count
                FROM (SELECT count(*) AS sites_total, count(*) FILTER (WHERE is_active) AS sites_active
                      FROM sites WHERE owner_user_id=:user OR owner_org_id=:org) sites
                CROSS JOIN (
                    SELECT count(*) AS warehouse_total, count(*) FILTER (WHERE NOT EXISTS (
                        SELECT FROM request_items ri WHERE ri.warehouse_item_id=wi.id AND ri.request_status='active'
                    )) AS warehouse_free
                    FROM warehouse_items wi WHERE (owner_user_id=:user OR owner_org_id=:org) AND deleted_at IS NULL
                ) warehouse
                CROSS JOIN (
                    SELECT count(*) FILTER (WHERE kind='sell') AS sales_active,
                           count(*) FILTER (WHERE kind='sell' AND deadline_at IS NULL) AS sales_lots,
                           count(*) FILTER (WHERE kind='sell' AND deadline_at IS NOT NULL) AS sales_removals,
                           count(*) FILTER (WHERE kind='buy') AS purchases_active
                    FROM requests WHERE (owner_user_id=:user OR owner_org_id=:org) AND status='active'
                ) sales
                CROSS JOIN (
                    SELECT count(*) FILTER (WHERE d.status IN ('proposed','requested','confirmed')) AS deals_active,
                           count(*) FILTER (WHERE d.status='completed') AS deals_completed
                    %s WHERE %s OR %s
                ) trades
                """.formatted(DEALS, BUYER, SELLER)).param("user", owner.userId()).param("org", owner.orgId())
                .param("actor", owner.actorId()).query(Summary.class).single();
    }

    public List<Task> tasks(OwnerContext owner) {
        return db.sql("""
                SELECT d.id, 'deal' AS type,
                       CASE WHEN d.status='proposed' THEN 'Рассмотрите предложение'
                            WHEN d.status='requested' THEN 'Подтвердите заказ'
                            WHEN %1$s THEN 'Подтвердите получение' ELSE 'Передайте материал' END AS title,
                       wi.title AS subtitle, '/deals/' || d.id AS link, d.status::text AS status, d.created_at
                %2$s
                WHERE (%1$s AND d.status IN ('proposed','confirmed'))
                   OR (%3$s AND d.status IN ('requested','confirmed'))
                UNION ALL
                SELECT r.id,'removal','Истекает срок вывоза',
                       string_agg(wi.title, ', ' ORDER BY wi.title), '/sales/' || r.id, r.status::text,r.created_at
                FROM requests r JOIN request_items ri ON ri.request_id=r.id
                JOIN warehouse_items wi ON wi.id=ri.warehouse_item_id AND wi.deleted_at IS NULL
                WHERE %3$s AND r.kind='sell' AND r.status='active'
                  AND r.deadline_at BETWEEN now() AND now()+interval '48 hours'
                GROUP BY r.id
                ORDER BY created_at DESC,id
                """.formatted(BUYER, DEALS, SELLER)).param("user", owner.userId()).param("org", owner.orgId())
                .query(Task.class).list();
    }
}

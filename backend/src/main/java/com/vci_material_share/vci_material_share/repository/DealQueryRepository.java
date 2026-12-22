package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.dto.DealDto.*;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class DealQueryRepository {
    private final JdbcClient db;

    static final String BUYER = "(o.buyer_user_id=:user OR o.buyer_org_id=:org)";
    static final String SELLER = "(r.owner_user_id=:user OR r.owner_org_id=:org)";
    static final String DEALS = """
            FROM deals d JOIN orders o ON o.id=d.order_id
            JOIN request_items ri ON ri.id=d.sell_item_id JOIN requests r ON r.id=ri.request_id
            JOIN warehouse_items wi ON wi.id=ri.warehouse_item_id
            """;

    public List<Details> find(OwnerContext owner, String role, String status, UUID id, UUID purchase) {
        String scope = switch (role) {
            case "buyer" -> BUYER;
            case "seller" -> SELLER;
            default -> owner.admin() && id != null ? "true" : "(" + BUYER + " OR " + SELLER + ")";
        };
        String sql = """
                SELECT d.id,d.order_id,d.status,
                       CASE WHEN :admin THEN 'admin' WHEN %s THEN 'buyer' ELSE 'seller' END AS my_role,
                       r.id AS request_id, ri.id AS request_item_id, wi.id AS warehouse_item_id,
                       wi.title AS item_title, c.name AS category_name, wi.unit, d.quantity, d.price_per_unit,
                       d.total_price, weight AS total_weight_kg,
                       CASE WHEN greatest(wi.width_cm,wi.length_cm,wi.height_cm)>600 THEN 'special'
                            WHEN weight<=1500 THEN 'car' WHEN weight<=5000 THEN 'truck_1_5t'
                            WHEN weight<=10000 THEN 'truck_5t' WHEN weight<=20000 THEN 'truck_10t'
                            ELSE 'truck_20t' END AS recommended_vehicle,
                       o.pickup_method, s.name AS site_name, s.address_text AS site_address,
                       coalesce(b.full_name,bo.name) AS buyer_name, coalesce(u.full_name,so.name) AS seller_name,
                       d.created_at,d.confirmed_at,d.completed_at,d.cancelled_at
                %s
                JOIN categories c ON c.id=wi.category_id JOIN sites s ON s.id=wi.site_id
                LEFT JOIN users u ON u.id=r.owner_user_id LEFT JOIN organizations so ON so.id=r.owner_org_id
                LEFT JOIN users b ON b.id=o.buyer_user_id LEFT JOIN organizations bo ON bo.id=o.buyer_org_id
                CROSS JOIN LATERAL (SELECT wi.weight_per_unit_kg * d.quantity AS weight) w
                WHERE %s AND (CAST(:id AS uuid) IS NULL OR d.id=:id)
                  AND (CAST(:purchase AS uuid) IS NULL OR o.buy_request_id=:purchase)
                  AND (:status='all' OR (:status='active' AND d.status IN ('proposed','requested','confirmed'))
                    OR (:status='completed' AND d.status='completed')
                    OR (:status='cancelled' AND d.status IN ('cancelled','rejected')))
                ORDER BY d.created_at DESC,d.id
                """.formatted(BUYER, DEALS, scope);
        return db.sql(sql).param("user", owner.userId()).param("org", owner.orgId()).param("admin", owner.admin())
                .param("id", id).param("purchase", purchase).param("status", status).query(Details.class).list();
    }

    public List<Review> reviews(UUID deal) {
        return db.sql("""
                SELECT id,author_side AS side,rating,comment,created_at FROM reviews
                WHERE deal_id=? ORDER BY created_at,id
                """).param(deal).query(Review.class).list();
    }
}

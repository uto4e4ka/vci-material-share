package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.dto.OfferDto.*;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class OfferRepository {
    private final JdbcClient db;

    static final String POINT = "ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography";

    // Подтверждённые сделки могут относиться и к предыдущей (например, истёкшей) продаже.
    static final String STOCK = """
            CROSS JOIN LATERAL (
                SELECT wi.quantity - coalesce(sum(d.quantity), 0) AS free_quantity
                FROM request_items sold JOIN deals d ON d.sell_item_id=sold.id
                WHERE sold.warehouse_item_id=wi.id AND d.status='confirmed'
            ) stock
            """;

    static final String SALES = """
            FROM request_items ri
            JOIN requests r ON r.id=ri.request_id
            JOIN warehouse_items wi ON wi.id=ri.warehouse_item_id
            JOIN sites s ON s.id=wi.site_id
            LEFT JOIN users u ON u.id=r.owner_user_id
            LEFT JOIN organizations org ON org.id=r.owner_org_id
            """;

    static final String VISIBLE = """
            r.kind='sell' AND r.status='active' AND (r.deadline_at IS NULL OR r.deadline_at > now())
            AND s.is_active AND wi.deleted_at IS NULL AND u.blocked_at IS NULL AND org.blocked_at IS NULL
            """;

    public List<Offer> find(Filter f, OwnerContext owner) {
        String order = switch (f.sort()) {
            case "distance" -> "distance_km";
            case "price_asc" -> "ri.price_per_unit";
            case "price_desc" -> "ri.price_per_unit DESC";
            default -> throw new BusinessException("Неизвестный порядок сортировки");
        };
        String sql = """
                SELECT r.id AS request_id, ri.id AS request_item_id,
                       CASE WHEN r.deadline_at IS NULL THEN 'lot' ELSE 'removal' END AS sale_type,
                       r.status, r.deadline_at, r.desired_date, r.desired_time, r.pickup_available,
                       r.delivery_available, wi.id AS warehouse_item_id, wi.title, wi.description,
                       wi.condition, wi.unit, wi.quantity, free_quantity, ri.price_per_unit, ri.min_quantity,
                       c.id AS category_id, c.name AS category_name, s.id AS site_id, s.name AS site_name,
                       s.address_text, ST_Y(s.location::geometry) AS lat, ST_X(s.location::geometry) AS lon,
                       ST_Distance(s.location, center.point)/1000 AS distance_km,
                       coalesce(u.full_name,org.name) AS owner_name, p.url AS photo_url,
                       coalesce(r.owner_user_id=:user OR r.owner_org_id=:org, false) AS is_own,
                       r.created_at, count(*) OVER () AS total
                """ + SALES + STOCK + """
                JOIN categories c ON c.id=wi.category_id
                LEFT JOIN warehouse_item_photos p ON p.item_id=wi.id AND p.sort_order=0
                CROSS JOIN (SELECT %s AS point) center
                WHERE %s AND free_quantity > 0
                  AND (center.point IS NULL OR ST_DWithin(s.location,center.point,:meters))
                  AND (CAST(:category AS integer) IS NULL OR wi.category_id=:category)
                  AND (:type='all' OR (:type='lot')=(r.deadline_at IS NULL))
                  AND strpos(lower(concat_ws(' ',wi.title,wi.description,c.name,s.name,s.address_text)),lower(:q)) > 0
                ORDER BY %s, r.created_at DESC, ri.id LIMIT :limit
                """.formatted(POINT, VISIBLE, order);
        return db.sql(sql).param("user", owner == null ? null : owner.userId())
                .param("org", owner == null ? null : owner.orgId()).param("lon", f.lon()).param("lat", f.lat())
                .param("meters", f.radiusKm() * 1000).param("category", f.categoryId())
                .param("type", f.saleType()).param("q", f.q()).param("limit", f.limit()).query(Offer.class).list();
    }

    public record Candidate(UUID sellId, UUID buyId, BigDecimal quantity) {}

    public List<Candidate> match(UUID purchase) {
        return db.sql("""
                SELECT ri.id AS sell_id, bi.id AS buy_id, least(free_quantity, demand.qty) AS quantity
                """ + SALES + STOCK + """
                JOIN requests b ON b.id=:purchase
                JOIN request_items bi ON bi.request_id=b.id AND bi.category_id=wi.category_id
                CROSS JOIN LATERAL (
                    SELECT CASE
                        WHEN bi.unit=wi.unit THEN bi.quantity
                        WHEN (bi.unit,wi.unit) IN (('t','kg'),('m3','l')) THEN bi.quantity * 1000
                        WHEN (bi.unit,wi.unit) IN (('kg','t'),('l','m3')) THEN trunc(bi.quantity / 1000, 2)
                    END AS qty
                ) demand
                WHERE %s
                  AND r.pickup_available AND demand.qty >= ri.min_quantity AND free_quantity >= ri.min_quantity
                  AND NOT coalesce(r.owner_user_id=b.owner_user_id OR r.owner_org_id=b.owner_org_id,false)
                  AND ST_DWithin(s.location,b.location,b.radius_km*1000)
                  AND NOT ST_DWithin(s.location,b.location,100)
                ORDER BY r.id, wi.id
                FOR UPDATE OF r, wi FOR SHARE OF s, ri
                """.formatted(VISIBLE)).param("purchase", purchase).query(Candidate.class).list();
    }
}

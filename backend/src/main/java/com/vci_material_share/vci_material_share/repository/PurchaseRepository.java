package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.PurchaseDto.*;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.*;

@Repository
@RequiredArgsConstructor
public class PurchaseRepository {
    private final JdbcClient db;

    public List<Purchase> find(OwnerContext owner, String status, UUID id) {
        List<Header> headers = db.sql("""
                SELECT r.id,r.status,r.deadline_at,r.desired_date,r.desired_time,
                       ST_Y(r.location::geometry) AS lat, ST_X(r.location::geometry) AS lon,
                       r.radius_km,r.comment,r.created_at,
                       (SELECT count(*) FROM orders o JOIN deals d ON d.order_id=o.id
                        WHERE o.buy_request_id=r.id) AS deals_count
                FROM requests r WHERE r.kind='buy' AND (r.owner_user_id=:user OR r.owner_org_id=:org)
                  AND (CAST(:id AS uuid) IS NULL OR r.id=:id) AND (:status='all' OR r.status::text=:status)
                ORDER BY r.created_at DESC,r.id
                """).param("org", owner.orgId()).param("user", owner.userId()).param("status", status)
                .param("id", id).query(Header.class).list();
        if (headers.isEmpty()) return List.of();

        Map<UUID, List<Item>> items = new HashMap<>();
        db.sql("""
                SELECT ri.request_id,ri.id,ri.category_id,c.name,ri.quantity,ri.unit
                FROM request_items ri JOIN categories c ON c.id=ri.category_id
                WHERE ri.request_id IN (:ids) ORDER BY c.name,ri.id
                """).param("ids", headers.stream().map(Header::id).toList()).query(rs -> {
                    var item = new Item(rs.getObject("id", UUID.class), rs.getInt("category_id"),
                            rs.getString("name"), rs.getBigDecimal("quantity"), rs.getString("unit"));
                    items.computeIfAbsent(rs.getObject("request_id", UUID.class), key -> new ArrayList<>()).add(item);
                });
        return headers.stream().map(h -> new Purchase(h, items.getOrDefault(h.id(), List.of()))).toList();
    }

    public UUID insert(OwnerContext owner, Create input) {
        var categories = input.items().stream().map(Line::categoryId).toList();
        if (db.sql("""
                SELECT id FROM categories c WHERE id IN (:ids)
                  AND NOT EXISTS (SELECT FROM categories child WHERE child.parent_id=c.id)
                ORDER BY id FOR SHARE
                """).param("ids", categories).query(Integer.class).list().size() != categories.size()) {
            throw new BusinessException("Укажите разные конечные категории");
        }
        UUID id = db.sql("""
                INSERT INTO requests(kind,owner_user_id,owner_org_id,created_by,location,radius_km,deadline_at,
                                     desired_date,desired_time,comment)
                VALUES ('buy',:user,:org,:actor,%s,:radius,:deadline,:date,:time,:comment) RETURNING id
                """.formatted(OfferRepository.POINT)).param("user", owner.userId()).param("org", owner.orgId())
                .param("actor", owner.actorId()).param("lon", input.location().getLon())
                .param("lat", input.location().getLat()).param("radius", input.radiusKm().intValueExact())
                .param("deadline", input.deadlineAt()).param("date", input.desiredDate())
                .param("time", input.desiredTime()).param("comment", input.comment()).query(UUID.class).single();
        for (Line item : input.items()) {
            db.sql("""
                    INSERT INTO request_items(request_id,kind,category_id,quantity,unit)
                    VALUES (?,'buy',?,?,CAST(? AS unit))
                    """).param(id).param(item.categoryId()).param(item.quantity())
                    .param(Unit.fromString(item.unit()).name().toLowerCase(Locale.ROOT)).update();
        }
        return id;
    }

    public void cancel(OwnerContext owner, UUID id) {
        String status = db.sql("""
                SELECT status FROM requests WHERE id=? AND kind='buy' AND (owner_user_id=? OR owner_org_id=?)
                FOR UPDATE
                """).param(id).param(owner.userId()).param(owner.orgId()).query(String.class).optional()
                .orElseThrow(() -> new NotFoundException("Закупка не найдена"));
        if (!status.equals("active")) throw new ConflictException("Закупка неактивна");
        db.sql("UPDATE requests SET status='cancelled',updated_at=now() WHERE id=?").param(id).update();
    }
}

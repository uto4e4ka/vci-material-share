package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.dto.DealDto.*;
import com.vci_material_share.vci_material_share.dto.site.Location;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static com.vci_material_share.vci_material_share.repository.OfferRepository.*;

@Repository
@RequiredArgsConstructor
public class TradeRepository {
    private final JdbcClient db;

    public record Sale(UUID requestId, UUID warehouseId, UUID ownerUserId, UUID ownerOrgId, boolean available,
                       boolean pickupAvailable, boolean deliveryAvailable, boolean tooClose, BigDecimal pricePerUnit,
                       BigDecimal minQuantity, BigDecimal quantity, BigDecimal freeQuantity) {}

    // Суммируем резервы отдельным запросом ПОСЛЕ ожидания блокировки (новый снимок READ COMMITTED).
    public Optional<Sale> lockSale(UUID item, Location destination) {
        var locked = db.sql("SELECT wi.id " + SALES + """
                WHERE ri.id=? AND r.kind='sell'
                FOR UPDATE OF r, wi FOR SHARE OF s, ri
                """).param(item).query(UUID.class).optional();
        return locked.isEmpty() ? Optional.empty() : readSale(item, destination);
    }

    /** Для подбора строки уже заблокированы запросом OfferRepository.match. */
    public Optional<Sale> readSale(UUID item, Location destination) {
        return db.sql("""
                SELECT r.id AS request_id, wi.id AS warehouse_id, r.owner_user_id, r.owner_org_id,
                       (%s) AS available, r.pickup_available, r.delivery_available,
                       coalesce(ST_DWithin(s.location,%s,100),false) AS too_close,
                       ri.price_per_unit, ri.min_quantity, wi.quantity, free_quantity
                """.formatted(VISIBLE, POINT) + SALES + STOCK + " WHERE ri.id=:item")
                .param("item", item).param("lon", destination == null ? null : destination.getLon())
                .param("lat", destination == null ? null : destination.getLat()).query(Sale.class).optional();
    }

    public UUID create(OwnerContext buyer, OrderInput input, BigDecimal price, UUID purchase, UUID buyItem) {
        Location point = input.destinationLocation();
        UUID order = db.sql("""
                INSERT INTO orders(buyer_user_id,buyer_org_id,created_by,buy_request_id,pickup_method,
                                   destination_location,destination_address,comment)
                VALUES (:user,:org,:actor,:purchase,CAST(:method AS pickup_method),%s,:address,:comment)
                RETURNING id
                """.formatted(POINT)).param("user", buyer.userId()).param("org", buyer.orgId())
                .param("actor", buyer.actorId()).param("purchase", purchase).param("method", input.pickupMethod())
                .param("lon", point == null ? null : point.getLon()).param("lat", point == null ? null : point.getLat())
                .param("address", input.destinationAddress()).param("comment", input.comment()).query(UUID.class).single();
        return db.sql("""
                INSERT INTO deals(order_id,sell_item_id,buy_item_id,status,quantity,price_per_unit,total_price)
                VALUES (:order,:sell,:buy,CAST(:status AS deal_status),:qty,:price,round(:qty * :price,2))
                RETURNING id
                """).param("order", order).param("sell", input.requestItemId()).param("buy", buyItem)
                .param("status", purchase == null ? "requested" : "proposed")
                .param("qty", input.quantity()).param("price", price).query(UUID.class).single();
    }

    public record Parties(UUID buyerUserId, UUID buyerOrgId, UUID sellerUserId, UUID sellerOrgId,
                          UUID sellItemId, UUID buyRequestId, UUID orderId, BigDecimal quantity, String status) {}

    public Parties parties(UUID id, boolean lock) {
        return db.sql("""
                SELECT o.buyer_user_id, o.buyer_org_id, r.owner_user_id AS seller_user_id,
                       r.owner_org_id AS seller_org_id, d.sell_item_id, o.buy_request_id, o.id AS order_id,
                       d.quantity, d.status
                FROM deals d JOIN orders o ON o.id=d.order_id
                JOIN request_items ri ON ri.id=d.sell_item_id JOIN requests r ON r.id=ri.request_id
                WHERE d.id=?
                """ + (lock ? " FOR UPDATE OF d" : "")).param(id).query(Parties.class).optional()
                .orElseThrow(() -> new NotFoundException("Сделка не найдена"));
    }

    public void lockActivePurchase(UUID id) {
        if (id != null && db.sql("""
                SELECT id FROM requests WHERE id=? AND status='active' AND deadline_at>now() FOR UPDATE
                """).param(id).query(UUID.class).optional().isEmpty()) {
            throw new ConflictException("Закупка недоступна");
        }
    }

    public void transition(UUID id, String status) {
        db.sql("""
                UPDATE deals SET status=CAST(:status AS deal_status), updated_at=now(),
                    confirmed_at=CASE WHEN :status='confirmed' THEN now() ELSE confirmed_at END,
                    completed_at=CASE WHEN :status='completed' THEN now() ELSE completed_at END,
                    cancelled_at=CASE WHEN :status='cancelled' THEN now() ELSE cancelled_at END
                WHERE id=:id
                """).param("id", id).param("status", status).update();
    }

    public void writeOff(Sale sale, BigDecimal amount) {
        if (sale.quantity().compareTo(amount) < 0) throw new ConflictException("Недостаточно товара");
        int updated = db.sql("""
                UPDATE warehouse_items SET updated_at=now(),
                    quantity=CASE WHEN quantity>:qty THEN quantity-:qty ELSE quantity END,
                    deleted_at=CASE WHEN quantity=:qty THEN now() END
                WHERE id=:id AND deleted_at IS NULL AND quantity>=:qty
                """).param("id", sale.warehouseId()).param("qty", amount).update();
        if (updated == 0) throw new ConflictException("Позиция уже списана");
        db.sql("""
                UPDATE requests SET status='fulfilled',updated_at=now()
                WHERE id=? AND status IN ('active','expired','blocked') AND NOT EXISTS (
                    SELECT 1 FROM request_items ri JOIN warehouse_items wi ON wi.id=ri.warehouse_item_id
                    WHERE ri.request_id=requests.id AND wi.deleted_at IS NULL
                )
                """).param(sale.requestId()).update();
    }

    public void cancelProposals(UUID purchase) {
        refreshOrders(db.sql("""
                UPDATE deals d SET status='cancelled',cancelled_at=now(),updated_at=now()
                FROM orders o WHERE o.id=d.order_id AND o.buy_request_id=? AND d.status='proposed'
                RETURNING d.order_id
                """).param(purchase).query(UUID.class).list());
    }

    public void cancelUserDeals(UUID user) {
        refreshOrders(db.sql("""
                UPDATE deals d SET status='cancelled',cancelled_at=now(),updated_at=now()
                FROM orders o, request_items ri JOIN requests r ON r.id=ri.request_id
                WHERE o.id=d.order_id AND ri.id=d.sell_item_id AND (o.buyer_user_id=:id OR r.owner_user_id=:id)
                  AND d.status IN ('proposed','requested','confirmed')
                RETURNING d.order_id
                """).param("id", user).query(UUID.class).list());
    }

    public void refreshOrders(Collection<UUID> orders) {
        if (orders.isEmpty()) return;
        db.sql("SELECT id FROM orders WHERE id IN (:ids) ORDER BY id FOR UPDATE")
                .param("ids", orders).query(UUID.class).list();
        db.sql("""
                UPDATE orders o SET updated_at=now(), status=(
                    SELECT CASE WHEN bool_or(status IN ('proposed','requested','confirmed')) THEN 'active'
                                WHEN bool_or(status='completed') THEN 'completed' ELSE 'cancelled' END::order_status
                    FROM deals WHERE order_id=o.id
                ) WHERE o.id IN (:ids)
                """).param("ids", orders).update();
    }

    public Review review(UUID id, UUID actor, Parties parties, boolean buyer, ReviewInput input) {
        return db.sql("""
                INSERT INTO reviews(deal_id,author_side,author_user_id,target_user_id,target_org_id,rating,comment)
                VALUES (?,CAST(? AS review_side),?,?,?,?,?) ON CONFLICT DO NOTHING
                RETURNING id,author_side AS side,rating,comment,created_at
                """).param(id).param(buyer ? "buyer" : "seller").param(actor)
                .param(buyer ? parties.sellerUserId() : parties.buyerUserId())
                .param(buyer ? parties.sellerOrgId() : parties.buyerOrgId())
                .param(input.rating().intValueExact()).param(input.comment())
                .query(Review.class).optional().orElseThrow(() -> new ConflictException("Отзыв уже оставлен"));
    }
}

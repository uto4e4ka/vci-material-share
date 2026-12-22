package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.*;
import com.vci_material_share.vci_material_share.dto.DealDto.*;
import com.vci_material_share.vci_material_share.repository.DealQueryRepository;
import com.vci_material_share.vci_material_share.repository.TradeRepository.Parties;
import com.vci_material_share.vci_material_share.repository.TradeRepository.Sale;
import com.vci_material_share.vci_material_share.repository.TradeRepository;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DealService {
    private final UserAccessValidator access;
    private final TradeRepository trades;
    private final DealQueryRepository queries;

    public List<Details> list(Jwt jwt, String org, String role, String status) {
        var owner = access.context(jwt, org);
        if (!Set.of("all", "buyer", "seller").contains(role)
                || !Set.of("all", "active", "completed", "cancelled").contains(status)) {
            throw new BusinessException("Недопустимый фильтр сделок");
        }
        return queries.find(owner, role, status, null, null);
    }

    public Card get(Jwt jwt, String org, UUID id) {
        return card(access.context(jwt, org), id);
    }

    private Card card(OwnerContext owner, UUID id) {
        Details deal = queries.find(owner, "all", "all", id, null).stream().findFirst()
                .orElseThrow(() -> new NotFoundException("Сделка не найдена"));
        var reviews = queries.reviews(id);
        boolean reviewed = reviews.stream().anyMatch(review -> review.side().equals(deal.myRole()));
        return new Card(deal, actions(deal.myRole(), deal.status(), reviewed), reviews);
    }

    static List<String> actions(String role, String status, boolean reviewed) {
        if (role.equals("admin")) return List.of();
        var actions = new ArrayList<String>();
        for (Action action : Action.values()) {
            if (action.allowedFor(role) && action.from.contains(status)) {
                actions.add(action.name().toLowerCase(Locale.ROOT));
            }
        }
        if ("completed".equals(status) && !reviewed) actions.add("review");
        return actions;
    }

    @Transactional
    public Card order(Jwt jwt, String org, OrderInput input) {
        OwnerContext buyer = access.writableContext(jwt, org);
        var sale = trades.lockSale(input.requestItemId(), input.destinationLocation())
                .orElseThrow(() -> new NotFoundException("Продажа не найдена"));
        validateOrder(buyer, input, sale);
        return card(buyer, trades.create(buyer, input, sale.pricePerUnit(), null, null));
    }

    static void validateOrder(OwnerContext buyer, OrderInput input, Sale sale) {
        if (buyer.owns(sale.ownerUserId(), sale.ownerOrgId())) {
            throw new BusinessException("Нельзя купить собственную позицию");
        }
        if (!sale.available()) throw new ConflictException("Продажа недоступна");
        if (sale.tooClose()) throw new BusinessException("Точка получения должна быть дальше 100 м");
        if (input.pickupMethod().equals("seller_delivery") ? !sale.deliveryAvailable() : !sale.pickupAvailable()) {
            throw new BusinessException("Способ получения недоступен");
        }
        if (input.quantity().compareTo(sale.minQuantity()) < 0) {
            throw new BusinessException("Количество меньше минимальной партии");
        }
        if (input.quantity().compareTo(sale.freeQuantity()) > 0) throw new ConflictException("Недостаточно товара");
        if (input.quantity().multiply(sale.pricePerUnit()).setScale(2, RoundingMode.HALF_UP).precision() > 12) {
            throw new BusinessException("Сумма сделки превышает допустимую");
        }
    }

    public enum Action {
        ACCEPT("buyer", "requested", "proposed"),
        CONFIRM("seller", "confirmed", "requested"),
        REJECT("seller", "rejected", "requested"),
        COMPLETE("buyer", "completed", "confirmed"),
        CANCEL(null, "cancelled", "proposed", "requested", "confirmed");

        final String role;
        final String next;
        final Set<String> from;

        Action(String role, String next, String... from) {
            this.role = role;
            this.next = next;
            this.from = Set.of(from);
        }

        boolean allowedFor(String side) {
            return role == null || role.equals(side);
        }
    }

    static String role(OwnerContext owner, Parties deal) {
        if (owner.owns(deal.buyerUserId(), deal.buyerOrgId())) return "buyer";
        if (owner.owns(deal.sellerUserId(), deal.sellerOrgId())) return "seller";
        throw new NotFoundException("Сделка не найдена");
    }

    @Transactional
    public Card change(Jwt jwt, String org, UUID id, Action action) {
        var owner = access.writableContext(jwt, org);
        Parties initial = trades.parties(id, false);
        String role = role(owner, initial);
        if (!action.allowedFor(role)) throw new ForbiddenException("Действие другой стороны");

        // Единый порядок блокировок: заявка, позиция, сделка, заказ.
        if (action == Action.ACCEPT) trades.lockActivePurchase(initial.buyRequestId());
        Sale sale = null;
        if (action == Action.ACCEPT || action == Action.CONFIRM || action == Action.COMPLETE) {
            sale = trades.lockSale(initial.sellItemId(), null)
                    .orElseThrow(() -> new ConflictException("Позиция недоступна"));
        }
        Parties current = trades.parties(id, true);
        if (!action.from.contains(current.status())) {
            throw new ConflictException("Переход из текущего статуса невозможен");
        }
        if ((action == Action.CONFIRM || action == Action.ACCEPT)
                && (!sale.available() || sale.freeQuantity().compareTo(current.quantity()) < 0)) {
            throw new ConflictException("Продажа недоступна или недостаточно товара");
        }
        if (action == Action.COMPLETE) trades.writeOff(sale, current.quantity());
        trades.transition(id, action.next);
        trades.refreshOrders(List.of(current.orderId()));
        return card(owner, id);
    }

    @Transactional
    public Review review(Jwt jwt, String org, UUID id, ReviewInput input) {
        var owner = access.writableContext(jwt, org);
        Parties current = trades.parties(id, true);
        String role = role(owner, current);
        if (!current.status().equals("completed")) throw new ConflictException("Сделка не завершена");
        return trades.review(id, owner.actorId(), current, role.equals("buyer"), input);
    }
}

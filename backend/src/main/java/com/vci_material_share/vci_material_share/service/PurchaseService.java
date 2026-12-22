package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.DealDto.OrderInput;
import com.vci_material_share.vci_material_share.dto.PurchaseDto.*;
import com.vci_material_share.vci_material_share.repository.*;
import com.vci_material_share.vci_material_share.secure.OwnerContext;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PurchaseService {
    private final UserAccessValidator access;
    private final PurchaseRepository purchases;
    private final OfferRepository offers;
    private final TradeRepository trades;
    private final DealQueryRepository deals;

    public List<Purchase> list(Jwt jwt, String org, String status) {
        var owner = access.context(jwt, org);
        if (!status.equals("all")) RequestStatus.fromString(status);
        return purchases.find(owner, status.strip().toLowerCase(Locale.ROOT), null);
    }

    private Purchase find(OwnerContext owner, UUID id) {
        return purchases.find(owner, "all", id).stream().findFirst()
                .orElseThrow(() -> new NotFoundException("Закупка не найдена"));
    }

    public Card get(Jwt jwt, String org, UUID id) {
        var owner = access.context(jwt, org);
        return new Card(find(owner, id), deals.find(owner, "buyer", "all", null, id));
    }

    @Transactional
    public Created create(Jwt jwt, String org, Create input) {
        var owner = access.writableContext(jwt, org);
        if (!input.deadlineAt().isAfter(OffsetDateTime.now()) || input.desiredDate().isBefore(LocalDate.now())
                || input.desiredDate().isAfter(input.deadlineAt().toLocalDate())) {
            throw new BusinessException("Проверьте срок и желаемую дату закупки");
        }
        UUID id = purchases.insert(owner, input);
        int matched = 0;
        // Повторная проверка под блокировкой: пока шёл подбор, продавец мог снять позицию.
        for (var candidate : offers.match(id)) {
            var sale = trades.readSale(candidate.sellId(), input.location()).orElse(null);
            if (sale == null || !sale.available() || !sale.pickupAvailable() || sale.tooClose()) continue;
            var quantity = candidate.quantity().min(sale.freeQuantity());
            if (quantity.compareTo(sale.minQuantity()) < 0) continue;
            var order = new OrderInput(candidate.sellId(), quantity, "self_pickup", input.location(), null, null);
            DealService.validateOrder(owner, order, sale);
            trades.create(owner, order, sale.pricePerUnit(), id, candidate.buyId());
            matched++;
        }
        return new Created(find(owner, id), matched);
    }

    @Transactional
    public Purchase cancel(Jwt jwt, String org, UUID id) {
        var owner = access.writableContext(jwt, org);
        purchases.cancel(owner, id);
        trades.cancelProposals(id);
        return find(owner, id);
    }
}

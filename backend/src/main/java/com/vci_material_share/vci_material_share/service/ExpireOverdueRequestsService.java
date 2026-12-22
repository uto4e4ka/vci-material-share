package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.repository.ExpiredRequestRepository;
import com.vci_material_share.vci_material_share.repository.TradeRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ExpireOverdueRequestsService {

    private static final Logger log = LoggerFactory.getLogger(ExpireOverdueRequestsService.class);

    private final ExpiredRequestRepository repository;
    private final TradeRepository trades;

    public ExpireOverdueRequestsService(ExpiredRequestRepository repository, TradeRepository trades) {
        this.repository = repository;
        this.trades = trades;
    }

    @Transactional
    public void execute() {
        long start = System.currentTimeMillis();
        List<UUID> purchases = repository.expireOverduePurchases();
        purchases.forEach(trades::cancelProposals);
        List<UUID> expiredIds = repository.expireOverdueSellRequests();
        long duration = System.currentTimeMillis() - start;

        log.info("expire_overdue_requests: purchases={}, sales={}, duration_ms={}",
                purchases.size(), expiredIds.size(), duration);
    }
}

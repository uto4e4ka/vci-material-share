package com.vci_material_share.vci_material_share.schedule;

import com.vci_material_share.vci_material_share.service.ExpireOverdueRequestsService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ExpireOverdueRequestsScheduler {

    private final ExpireOverdueRequestsService service;

    public ExpireOverdueRequestsScheduler(ExpireOverdueRequestsService service) {
        this.service = service;
    }

    @Scheduled(cron = "#{@expireScheduleProperties.cron}",
            zone = "#{@expireScheduleProperties.zone}")
    public void run() {
        service.execute();
    }
}
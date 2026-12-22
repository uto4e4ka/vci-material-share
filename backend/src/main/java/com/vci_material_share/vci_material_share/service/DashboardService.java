package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.dto.DashboardDto.*;
import com.vci_material_share.vci_material_share.repository.DashboardRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {
    private final UserAccessValidator access;
    private final DashboardRepository dashboard;

    public Summary summary(Jwt jwt, String org) {
        return dashboard.summary(access.context(jwt, org));
    }

    public Tasks tasks(Jwt jwt, String org) {
        var items = dashboard.tasks(access.context(jwt, org));
        return new Tasks(items, items.size());
    }
}

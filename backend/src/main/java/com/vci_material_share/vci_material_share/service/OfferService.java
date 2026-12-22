package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.dto.OfferDto.*;
import com.vci_material_share.vci_material_share.repository.OfferRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OfferService {
    private final UserAccessValidator access;
    private final OfferRepository offers;

    public Results find(Jwt jwt, String org, Filter filter) {
        if ((filter.lat() == null) != (filter.lon() == null)
                || (filter.lat() != null && (!Double.isFinite(filter.lat()) || !Double.isFinite(filter.lon())
                || Math.abs(filter.lat()) > 90 || Math.abs(filter.lon()) > 180))) {
            throw new BusinessException("Укажите корректные широту и долготу");
        }
        if (filter.radiusKm() < 1 || filter.radiusKm() > 100 || filter.limit() < 1
                || !Set.of("all", "lot", "removal").contains(filter.saleType())) {
            throw new BusinessException("Некорректные параметры поиска");
        }
        var context = access.publicContext(jwt, org);
        var items = offers.find(filter, context);
        return new Results(items, items.isEmpty() ? 0 : items.getFirst().total());
    }
}

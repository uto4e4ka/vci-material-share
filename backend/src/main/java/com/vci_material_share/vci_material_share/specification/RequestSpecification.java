package com.vci_material_share.vci_material_share.specification;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteStatusRequested;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class RequestSpecification {

    public static Specification<Request> filter(SiteContextDto context,
                                                RequestKind kind,
                                                SaleType type,
                                                RequestStatus status) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (context.getOrganization() == null) {
                predicates.add(cb.equal(root.get("ownerUser").get("id"), context.getUser().getId()));
            } else {
                predicates.add(cb.equal(root.get("ownerOrganization").get("id"), context.getOrganization().getId()));
            }

            predicates.add(cb.equal(root.get("kind"), kind));

            if (type == SaleType.LOT) {
                predicates.add(cb.isNull(root.get("deadlineAt")));
            }
            else if (type == SaleType.REMOVAL) {
                predicates.add(cb.isNotNull(root.get("deadlineAt")));
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

}

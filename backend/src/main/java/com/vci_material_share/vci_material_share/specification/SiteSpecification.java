package com.vci_material_share.vci_material_share.specification;

import java.util.ArrayList;
import java.util.List;

import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import org.springframework.data.jpa.domain.Specification;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SiteStatusRequested;
import com.vci_material_share.vci_material_share.domain.Site;

import jakarta.persistence.criteria.Predicate;

public class SiteSpecification {

    private SiteSpecification() {
    }

    public static Specification<Site> filter(SiteContextDto context,
                                             SiteStatusRequested status,
                                             String q) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (context.getUser()!= null) {
                predicates.add(cb.equal(root.get("ownerUser").get("id"), context.getUser().getId()));
            } else {
                predicates.add(cb.equal(root.get("ownerOrganization").get("id"), context.getOrganization().getId()));
            }

            if (status == SiteStatusRequested.ACTIVE) {
                predicates.add(cb.isTrue(root.get("isActive")));
            } else if (status == SiteStatusRequested.INACTIVE) {
                predicates.add(cb.isFalse(root.get("isActive")));
            }


            if (q != null) {
                String like = "%" + q.toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), like),
                        cb.like(cb.lower(root.get("addressText")), like)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
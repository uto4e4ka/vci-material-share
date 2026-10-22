package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum ComplaintStatus {
    NEW("new"),
    IN_REVIEW("in_review"),
    RESOLVED("resolved"),
    REJECTED("rejected");

    @EnumeratedValue
    private final String databaseValue;
}

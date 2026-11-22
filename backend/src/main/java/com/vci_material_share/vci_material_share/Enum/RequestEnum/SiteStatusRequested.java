package com.vci_material_share.vci_material_share.Enum.RequestEnum;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum SiteStatusRequested {
    ALL("all"),
    ACTIVE("active"),
    INACTIVE("inactive");

    @EnumeratedValue
    private final String databaseValue;
}

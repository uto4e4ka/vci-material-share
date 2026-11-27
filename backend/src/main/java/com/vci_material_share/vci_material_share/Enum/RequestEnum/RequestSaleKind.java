package com.vci_material_share.vci_material_share.Enum.RequestEnum;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum RequestSaleKind {
    ALL("all"),
    SELL("sell"),
    BUY("sell_deadline");

    @EnumeratedValue
    private final String databaseValue;
}

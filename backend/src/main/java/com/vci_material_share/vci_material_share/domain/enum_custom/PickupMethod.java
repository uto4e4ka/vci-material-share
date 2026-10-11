package com.vci_material_share.vci_material_share.domain.enum_custom;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum PickupMethod {
    SELF_PICKUP("self_pickup"),
    SELLER_DELIVERY("seller_delivery"),
    PLATFORM_LOGISTICS("platform_logistics");

    @EnumeratedValue
    private final String databaseValue;
}

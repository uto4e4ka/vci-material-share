package com.vci_material_share.vci_material_share.Enum.RequestEnum;

import jakarta.persistence.EnumeratedValue;
import lombok.AllArgsConstructor;

@AllArgsConstructor
public enum SiteSortRequested {

    ACTIVE_FIRST("active_first"),
    NAME_ASC("name_asc"),
    CREATED_DESC("created_desc");

    @EnumeratedValue
    private final String databaseValue;

}

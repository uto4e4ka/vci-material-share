package com.vci_material_share.vci_material_share.Enum.ResponseEnum;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public enum UiStatus {
    FREE("свободна"),
    IN_LOT("в лоте"),
    IN_REMOVAL("в заявке на вывоз");
    private final String uiStatusLable;
}

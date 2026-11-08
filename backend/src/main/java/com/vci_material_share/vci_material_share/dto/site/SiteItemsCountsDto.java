package com.vci_material_share.vci_material_share.dto.site;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class SiteItemsCountsDto {
    private List<SiteResponseDto> items;
    private CountsDto counts;
}

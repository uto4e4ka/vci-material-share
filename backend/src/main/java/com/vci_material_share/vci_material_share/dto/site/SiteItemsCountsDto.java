package com.vci_material_share.vci_material_share.dto.site;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "Список площадок со счётчиками по статусам")
public class SiteItemsCountsDto {
    @Schema(description = "Площадки, подходящие под фильтры")
    private List<SiteResponseDto> items;
    @Schema(description = "Счётчики all/active/inactive")
    private CountsDto counts;
}

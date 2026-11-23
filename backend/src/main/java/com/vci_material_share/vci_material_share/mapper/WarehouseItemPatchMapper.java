package com.vci_material_share.vci_material_share.mapper;

import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.ItemCondition;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import com.vci_material_share.vci_material_share.dto.warehouse.WarehouseItemUpdateRequestDto;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;
import org.mapstruct.NullValuePropertyMappingStrategy;
import org.mapstruct.ReportingPolicy;

/**
 * Частичное обновление позиции склада: {@code null} в DTO означает «поле не
 * передано, не менять».
 *
 * <p>Маппит только поля, которые в БД объявлены {@code NOT NULL} — для них
 * различие «не передано / null» не нужно. Поля, которые можно очистить
 * ({@code description}, {@code storage_conditions}), намеренно не маппятся:
 * у них три состояния, и они применяются в сервисе по presence-флагам DTO.
 *
 * <p>{@code category}, {@code site} и {@code photos} тоже не маппятся: им нужны
 * проверки и резолвинг через репозитории/сервисы, это делает сервис.
 */
@Mapper(componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE,
        unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface WarehouseItemPatchMapper {

    @BeanMapping(ignoreByDefault = true)
    @Mapping(target = "title", source = "title")
    @Mapping(target = "quantity", source = "quantity")
    @Mapping(target = "lengthCm", source = "lengthCm")
    @Mapping(target = "widthCm", source = "widthCm")
    @Mapping(target = "heightCm", source = "heightCm")
    @Mapping(target = "weightPerUnitKg", source = "weightPerUnitKg")
    @Mapping(target = "volumePerUnitM3", source = "volumePerUnitM3")
    @Mapping(target = "loadingRequired", source = "loadingRequired")
    @Mapping(target = "unloadingRequired", source = "unloadingRequired")
    @Mapping(target = "condition", source = "condition", qualifiedByName = "toItemCondition")
    @Mapping(target = "unit", source = "unit", qualifiedByName = "toUnit")
    void patch(WarehouseItemUpdateRequestDto dto, @MappingTarget WarehousItem item);

    @Named("toItemCondition")
    default ItemCondition toItemCondition(String value) {
        return ItemCondition.fromString(value);
    }

    @Named("toUnit")
    default Unit toUnit(String value) {
        return Unit.fromString(value);
    }
}

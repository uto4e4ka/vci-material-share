package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.RequestSaleKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.SaleResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.RequestSaleService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/sales")
public class RequestSaleController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final UserAccessValidator userAccessValidator;
    private final RequestSaleService requestSaleService;

    //Лот = заявка вида `sell` без дедлайна. Заявка на вывоз =  `sell` с дедлайном. Заявка на закупку =`buy` , дедлайн обязателен.

//    @GetMapping
//    private List<SaleResponseDto> getSales(
//            @AuthenticationPrincipal Jwt jwt,
//            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
//            @RequestHeader RequestSaleKind kind,
//            @RequestHeader RequestStatus status
//            )
//    {
//        return requestSaleService.getSales(userAccessValidator.requireKeycloakId(jwt), organizationId, status, kind);
//    }

//    @GetMapping("/{id}")
//    private SaleResponseDto getSingleSale(
//            @AuthenticationPrincipal Jwt jwt,
//            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
//            @RequestHeader String id
//    )
//    {
//        return requestSaleService.getSingleSale(userAccessValidator.requireKeycloakId(jwt), organizationId, id);
//    }

}

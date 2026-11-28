package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.SaleType;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.RequestService;
import org.springframework.security.oauth2.jwt.Jwt;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/v1/requests")
public class RequestController {

    public static final String ORGANIZATION_CONTEXT_HEADER = "X-Organization-Id";

    private final UserAccessValidator userAccessValidator;
    private final RequestService requestService;

    @GetMapping
    private List<RequestResponseDto> getSales(
            @RequestParam String kind,
            @RequestParam(required = false, defaultValue = "all") String sale_type,
            @RequestParam(required = false, defaultValue = "all") String status,
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId
            )
    {
        return requestService.getRequests(kind, sale_type, status, userAccessValidator.requireKeycloakId(jwt), organizationId);
    }

    @GetMapping("/{id}")
    private RequestResponseDto getSingleSale(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @RequestHeader String id
    )
    {
        return requestService.getSingleRequest(userAccessValidator.requireKeycloakId(jwt), organizationId, id);
    }

}

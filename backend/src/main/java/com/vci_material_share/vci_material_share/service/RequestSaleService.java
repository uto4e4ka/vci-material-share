package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.Enum.RequestEnum.RequestSaleKind;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Request;
import com.vci_material_share.vci_material_share.domain.WarehousItem;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestKind;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.request.SaleResponseDto;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.repository.RequestRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.antlr.v4.runtime.Parser;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class RequestSaleService {

    private final UserAccessValidator userAccessValidator;
    private final RequestRepository requestRepository;

//    public List<SaleResponseDto> getSales(String keycloakId, String organizationId, RequestStatus status, RequestSaleKind kind)
//    {
//        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
//        userAccessValidator.requireNotAdmin(context.getUser());
//
//        return null;
//    }

//    public SaleResponseDto getSingleSale(String keycloakId, String organizationId, String id)
//    {
//        SiteContextDto context = userAccessValidator.resolveContext(organizationId, keycloakId);
//        userAccessValidator.requireNotAdmin(context.getUser());
//
//        Request request = findRequestSaleInContext(id, context);
//
//    }

    private Request findRequestSaleInContext(String id, SiteContextDto context)
    {
        Request request = requestRepository.findById(UuidUtils.parseUuid(id, "requestId"))
                .orElseThrow(() -> new NotFoundException(id + " not found"));

        if (!isRequestInContext(request, context) || request.getKind() != RequestKind.SELL){
            throw new NotFoundException(id + " not found");
        }

        return request;
    }

    private boolean isRequestInContext(Request request, SiteContextDto context)
    {
        if (context.getOrganization() != null) {
            return request.getOwnerOrganization() != null
                    && context.getOrganization().getId().equals(request.getOwnerOrganization().getId());
        }

        return request.getOwnerUser() != null
                && context.getUser().getId().equals(request.getOwnerUser().getId());
    }

}

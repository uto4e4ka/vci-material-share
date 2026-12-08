package com.vci_material_share.vci_material_share.controller;

import com.vci_material_share.vci_material_share.dto.request.RequestItemPatchDto;
import com.vci_material_share.vci_material_share.dto.request.RequestRequestDto;
import com.vci_material_share.vci_material_share.dto.request.RequestResponseDto;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.RequestService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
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
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.getRequests(kind, sale_type, status, userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }

    @GetMapping("/{id}")
    private RequestResponseDto getSingleSale(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId,
            @PathVariable("id") String id) {
        return requestService.getSingleRequest(userAccessValidator.requireKeycloakId(jwt), organizationId, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RequestResponseDto publicRequest(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody RequestRequestDto dto,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.publicRequest(dto, userAccessValidator.requireKeycloakId(jwt), organizationId);
    }

    @PatchMapping("/{id}")
    public RequestResponseDto patchRequest(
            @PathVariable String id,
            @RequestBody @Valid List<RequestItemPatchDto> patch,
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.patchRequest(
                id, patch,
                userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }

    @PostMapping("/{id}/cancel")
    public RequestResponseDto cancelRequest(
            @PathVariable String id,
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader(value = ORGANIZATION_CONTEXT_HEADER, required = false) String organizationId) {
        return requestService.cancelRequest(
                id,
                userAccessValidator.requireKeycloakId(jwt),
                organizationId);
    }


}

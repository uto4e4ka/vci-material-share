package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.domain.enum_custom.RequestStatus;
import com.vci_material_share.vci_material_share.dto.AdminDto.*;
import com.vci_material_share.vci_material_share.repository.ModerationRepository;
import com.vci_material_share.vci_material_share.repository.TradeRepository;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminService {
    private final UserAccessValidator access;
    private final ModerationRepository moderation;
    private final TradeRepository trades;

    public Overview overview(Jwt jwt) {
        access.requireAdmin(jwt);
        return moderation.overview();
    }

    @Transactional
    public Category create(Jwt jwt, CreateCategory input) {
        access.requireAdmin(jwt);
        return moderation.save(null, input.name(), input.slug(), input.parentId());
    }

    @Transactional
    public Category patch(Jwt jwt, int id, PatchCategory input) {
        access.requireAdmin(jwt);
        var category = moderation.lockCategory(id);
        return moderation.save(id, input.getName() == null ? category.name() : input.getName(),
                input.getSlug() == null ? category.slug() : input.getSlug(),
                input.isParentPresent() ? input.getParentId() : category.parentId());
    }

    @Transactional
    public void delete(Jwt jwt, int id) {
        access.requireAdmin(jwt);
        moderation.lockCategory(id);
        if (moderation.hasChildren(id) || moderation.used(id)) {
            throw new ConflictException("У категории есть дочерние категории или связанные позиции");
        }
        moderation.delete(id);
    }

    public List<RequestInfo> requests(Jwt jwt, String status) {
        access.requireAdmin(jwt);
        if (!status.equals("all")) RequestStatus.fromString(status);
        return moderation.requests(status.strip().toLowerCase(Locale.ROOT));
    }

    @Transactional
    public RequestInfo moderateRequest(Jwt jwt, UUID id, boolean block, String reason) {
        access.requireAdmin(jwt);
        return moderation.moderateRequest(id, block, reason);
    }

    public List<UserInfo> users(Jwt jwt) {
        access.requireAdmin(jwt);
        return moderation.users();
    }

    @Transactional
    public UserInfo moderateUser(Jwt jwt, UUID id, boolean block, String reason) {
        UUID admin = access.requireAdmin(jwt).getId();
        if (admin.equals(id)) throw new ConflictException("Нельзя заблокировать самого себя");
        var user = moderation.moderateUser(id, admin, block, reason);
        if (block) trades.cancelUserDeals(id);
        return user;
    }

    public List<Complaint> complaints(Jwt jwt, String status) {
        access.requireAdmin(jwt);
        if (!Set.of("all", "new", "resolved", "rejected").contains(status)) {
            throw new BusinessException("Недопустимый статус жалобы");
        }
        return moderation.complaints(status);
    }

    @Transactional
    public Complaint decide(Jwt jwt, UUID id, boolean resolve, String resolution) {
        return moderation.decide(id, access.requireAdmin(jwt).getId(), resolve, resolution);
    }
}

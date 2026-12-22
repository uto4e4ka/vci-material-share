package com.vci_material_share.vci_material_share.secure;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.common.exception.ForbiddenException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.common.util.UuidUtils;
import com.vci_material_share.vci_material_share.domain.Organization;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.site.SiteContextDto;
import com.vci_material_share.vci_material_share.repository.OrganizationMemberRepository;
import com.vci_material_share.vci_material_share.repository.OrganizationRepository;
import com.vci_material_share.vci_material_share.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Проверяет пользователя и его доступ к данным: извлекает keycloakId из JWT,
 * загружает активного пользователя, проверяет членство в организации и ограничения
 * для администраторов.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class UserAccessValidator {

    private static final String NO_ACCESS_MESSAGE = "Нет доступа";

    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final OrganizationMemberRepository organizationMemberRepository;

    public OwnerContext context(Jwt jwt, String organizationId) {
        var context = resolveContext(organizationId, requireKeycloakId(jwt));
        return new OwnerContext(context.getUser().getId(),
                context.getOrganization() == null ? null : context.getOrganization().getId(),
                context.getUser().isAdmin());
    }

    public OwnerContext publicContext(Jwt jwt, String organizationId) {
        if (jwt == null) return null;
        try {
            return context(jwt, organizationId);
        } catch (NotFoundException ex) {
            // Сессия Keycloak уже есть, локальный профиль ещё не создан.
            return null;
        }
    }

    public OwnerContext writableContext(Jwt jwt, String organizationId) {
        var context = context(jwt, organizationId);
        // Блокировка пользователя и выход из организации не должны опередить запись заказа.
        if (context.admin() || userRepository.lockActive(context.actorId()).isEmpty()
                || (context.orgId() != null && organizationMemberRepository
                        .lockActiveMembership(context.orgId(), context.actorId()).isEmpty())) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        return context;
    }

    public User requireAdmin(Jwt jwt) {
        User user = requireActiveUser(requireKeycloakId(jwt));
        if (!user.isAdmin()) {
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        return user;
    }

    public String requireKeycloakId(Jwt jwt) {
        if (jwt == null) {
            log.warn("Access rejected: JWT is missing");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Отсутствует токен");
        }
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            log.warn("Access rejected: JWT does not contain a subject");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        return keycloakId;
    }

    public SiteContextDto resolveContext(String organizationId, String keycloakId) {
        if (organizationId == null || organizationId.isBlank()) {
            return new SiteContextDto(null, requireActiveUser(keycloakId));
        }

        UUID parsedOrganizationId = UuidUtils.parseUuid(organizationId, "organizationId");
        User user = requireActiveUser(keycloakId);

        Organization organization = organizationRepository.findById(parsedOrganizationId)
                .orElseThrow(() -> {
                    log.warn("Access rejected: organization '{}' not found (keycloakId='{}')",
                            organizationId, keycloakId);
                    return new ForbiddenException(NO_ACCESS_MESSAGE);
                });
        if (organization.getBlockedAt() != null) {
            log.warn("Access rejected: organization '{}' is blocked (user='{}')",
                    parsedOrganizationId, user.getId());
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        if (!organizationMemberRepository
                .existsByIdOrganizationIdAndIdUserId(parsedOrganizationId, user.getId())) {
            log.warn("Access rejected: user '{}' is not a member of organization '{}'",
                    user.getId(), parsedOrganizationId);
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }

        return new SiteContextDto(organization, user);
    }

    public User requireActiveUser(String keycloakId) {
        UUID parsedKeycloakId = UuidUtils.parseUuid(keycloakId, "keycloakId");
        User user = userRepository.findByKeycloakId(parsedKeycloakId)
                .orElseThrow(() -> {
                    log.warn("Access rejected: user with keycloakId '{}' not found", keycloakId);
                    return new NotFoundException(User.class.getSimpleName(), keycloakId);
                });
        if (user.getBlockedAt() != null) {
            log.warn("Access rejected: user '{}' is blocked", user.getId());
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
        return user;
    }

    public void requireActiveUser(User user){
        if (user.getBlockedAt() != null) {
            log.warn("Access rejected: user '{}' is blocked", user.getId());
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
    }

    public void requireNotAdmin(User user) {
        if (user.isAdmin()) {
            log.warn("Access rejected: admin user '{}' is not allowed to perform this action", user.getId());
            throw new ForbiddenException(NO_ACCESS_MESSAGE);
        }
    }
}

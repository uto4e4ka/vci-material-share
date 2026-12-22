package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.*;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.OrganisationDto.*;
import com.vci_material_share.vci_material_share.repository.OrganisationDirectory;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrganisationService {
    private final UserAccessValidator access;
    private final OrganisationDirectory directory;

    public Organisations my(Jwt jwt, int limit) {
        User actor = access.requireActiveUser(access.requireKeycloakId(jwt));
        if (limit < 1) throw new BusinessException("limit должен быть положительным");
        return directory.my(actor, limit);
    }

    public Card get(Jwt jwt, UUID id) {
        return directory.get(access.requireActiveUser(access.requireKeycloakId(jwt)), id);
    }

    @Transactional
    public Card create(Jwt jwt, Create body) {
        var actor = access.writableContext(jwt, null);
        return get(jwt, directory.create(actor.actorId(), body));
    }

    // Все изменения состава сериализуются на одной строке, включая проверку прав после ожидания.
    private UUID lockMembership(Jwt jwt, UUID id) {
        UUID actor = access.writableContext(jwt, null).actorId();
        if (!directory.lockActive(id) || directory.membership(id, actor).isEmpty()) {
            throw new ForbiddenException("Нет доступа");
        }
        return actor;
    }

    @Transactional
    public Card add(Jwt jwt, UUID id, String email) {
        lockMembership(jwt, id);
        directory.add(id, email);
        return get(jwt, id);
    }

    @Transactional
    public void remove(Jwt jwt, UUID id, UUID user) {
        lockMembership(jwt, id);
        if (directory.membership(id, user).orElseThrow(() -> new NotFoundException("Участник не найден"))) {
            throw new ConflictException("Сначала передайте права создателя");
        }
        directory.remove(id, user);
    }

    @Transactional
    public Card transfer(Jwt jwt, UUID id, UUID user) {
        UUID actor = lockMembership(jwt, id);
        if (!directory.membership(id, actor).orElse(false)) throw new ForbiddenException("Только для создателя");
        if (actor.equals(user)) throw new ConflictException("Выберите другого участника");
        if (directory.membership(id, user).isEmpty()) throw new NotFoundException("Участник не найден");
        directory.transfer(id, actor, user);
        return get(jwt, id);
    }
}

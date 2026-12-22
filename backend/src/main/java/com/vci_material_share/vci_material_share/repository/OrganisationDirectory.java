package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.OrganisationDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class OrganisationDirectory {
    private final JdbcClient db;

    private static final String SUMMARY = """
            SELECT o.id, o.name, o.inn, coalesce(m.is_creator, false) AS is_creator,
                   (SELECT count(*) FROM organization_members WHERE organization_id=o.id) AS members_count,
                   o.blocked_at, o.created_at
            FROM organizations o
            LEFT JOIN organization_members m ON m.organization_id=o.id AND m.user_id=:actor
            """;

    public Organisations my(User actor, int limit) {
        return new Organisations(db.sql(SUMMARY + """
                WHERE m.user_id IS NOT NULL ORDER BY o.name, o.id LIMIT :limit
                """).param("actor", actor.getId()).param("limit", limit).query(Summary.class).list());
    }

    public Card get(User actor, UUID id) {
        Summary summary = db.sql(SUMMARY + " WHERE o.id=:id AND (m.user_id IS NOT NULL OR :admin)")
                .param("id", id).param("actor", actor.getId()).param("admin", actor.isAdmin())
                .query(Summary.class).optional().orElseThrow(() -> new NotFoundException("Организация не найдена"));
        var members = db.sql("""
                SELECT user_id, full_name, email, is_creator, joined_at
                FROM organization_members JOIN users ON users.id=user_id
                WHERE organization_id=? ORDER BY is_creator DESC, joined_at, user_id
                """).param(id).query(Member.class).list();
        return new Card(summary, members);
    }

    public UUID create(UUID actor, Create body) {
        UUID id = db.sql("""
                INSERT INTO organizations(name, inn) VALUES (?, ?)
                ON CONFLICT (inn) DO NOTHING RETURNING id
                """).param(body.name().strip()).param(body.inn()).query(UUID.class).optional()
                .orElseThrow(() -> new ConflictException("ИНН уже зарегистрирован"));
        db.sql("INSERT INTO organization_members(organization_id,user_id,is_creator) VALUES (?,?,true)")
                .param(id).param(actor).update();
        return id;
    }

    public boolean lockActive(UUID id) {
        return db.sql("SELECT blocked_at IS NULL FROM organizations WHERE id=? FOR UPDATE")
                .param(id).query(Boolean.class).optional().orElse(false);
    }

    public Optional<Boolean> membership(UUID id, UUID user) {
        return db.sql("SELECT is_creator FROM organization_members WHERE organization_id=? AND user_id=?")
                .param(id).param(user).query(Boolean.class).optional();
    }

    public void add(UUID id, String email) {
        UUID user = db.sql("SELECT id FROM users WHERE email=?").param(email).query(UUID.class).optional()
                .orElseThrow(() -> new NotFoundException("Пользователь не найден"));
        if (db.sql("INSERT INTO organization_members(organization_id,user_id) VALUES (?,?) ON CONFLICT DO NOTHING")
                .param(id).param(user).update() == 0) throw new ConflictException("Уже состоит в организации");
    }

    public void remove(UUID id, UUID user) {
        db.sql("DELETE FROM organization_members WHERE organization_id=? AND user_id=?")
                .param(id).param(user).update();
    }

    public void transfer(UUID id, UUID actor, UUID user) {
        String update = "UPDATE organization_members SET is_creator=? WHERE organization_id=? AND user_id=?";
        db.sql(update).param(false).param(id).param(actor).update();
        db.sql(update).param(true).param(id).param(user).update();
    }
}

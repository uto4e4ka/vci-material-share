package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.common.exception.BusinessException;
import com.vci_material_share.vci_material_share.common.exception.ConflictException;
import com.vci_material_share.vci_material_share.common.exception.NotFoundException;
import com.vci_material_share.vci_material_share.dto.AdminDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class ModerationRepository {
    private final JdbcClient db;

    public Overview overview() {
        return db.sql("""
                SELECT count(*) AS users_total, count(blocked_at) AS users_blocked,
                       (SELECT count(*) FROM organizations) AS organisations_total,
                       (SELECT count(*) FROM requests WHERE status='active') AS requests_active,
                       (SELECT count(*) FROM requests WHERE status='blocked') AS requests_blocked,
                       (SELECT count(*) FROM deals) AS deals_total,
                       (SELECT count(*) FROM complaints WHERE status IN ('new','in_review')) AS complaints_open,
                       (SELECT count(*) FROM categories) AS categories_total
                FROM users
                """).query(Overview.class).single();
    }

    public Category lockCategory(int id) {
        return db.sql("SELECT id,parent_id,name,slug FROM categories WHERE id=? FOR UPDATE")
                .param(id).query(Category.class).optional().orElseThrow(() -> new NotFoundException("Категория не найдена"));
    }

    public boolean used(int id) {
        return db.sql("""
                SELECT EXISTS(SELECT FROM warehouse_items WHERE category_id=:id)
                    OR EXISTS(SELECT FROM request_items WHERE category_id=:id)
                """).param("id", id).query(Boolean.class).single();
    }

    public boolean hasChildren(int id) {
        return db.sql("SELECT EXISTS(SELECT FROM categories WHERE parent_id=?)")
                .param(id).query(Boolean.class).single();
    }

    public void delete(int id) {
        db.sql("DELETE FROM categories WHERE id=?").param(id).update();
    }

    public Category save(Integer id, String name, String slug, Integer parent) {
        if (parent != null) {
            lockCategory(parent);
            if (used(parent)) throw new ConflictException("Родительская категория уже используется как конечная");
            if (id != null && db.sql("""
                    WITH RECURSIVE ancestors AS (
                        SELECT id,parent_id FROM categories WHERE id=?
                        UNION SELECT c.id,c.parent_id FROM categories c JOIN ancestors a ON a.parent_id=c.id
                    ) SELECT EXISTS(SELECT FROM ancestors WHERE id=?)
                    """).param(parent).param(id).query(Boolean.class).single()) {
                throw new BusinessException("Цикл в дереве категорий");
            }
        }
        try {
            String sql = id == null
                    ? "INSERT INTO categories(name,slug,parent_id) VALUES (:name,:slug,:parent)"
                    : "UPDATE categories SET name=:name,slug=:slug,parent_id=:parent WHERE id=:id";
            return db.sql(sql + " RETURNING id,parent_id,name,slug").param("name", name.strip())
                    .param("slug", slug.strip()).param("parent", parent).param("id", id).query(Category.class).single();
        } catch (DuplicateKeyException ex) {
            throw new ConflictException("Slug уже используется");
        }
    }

    private static final String REQUESTS = """
            SELECT r.id,r.kind,r.status,r.owner_user_id,r.owner_org_id,coalesce(u.full_name,o.name) AS owner_name,
                   r.deadline_at,r.comment,r.blocked_reason,r.created_at
            FROM requests r LEFT JOIN users u ON u.id=r.owner_user_id LEFT JOIN organizations o ON o.id=r.owner_org_id
            """;

    public List<RequestInfo> requests(String status) {
        return db.sql(REQUESTS + " WHERE :status='all' OR r.status::text=:status ORDER BY r.created_at DESC,r.id")
                .param("status", status).query(RequestInfo.class).list();
    }

    public RequestInfo moderateRequest(UUID id, boolean block, String reason) {
        String current = db.sql("SELECT status FROM requests WHERE id=? FOR UPDATE")
                .param(id).query(String.class).optional().orElseThrow(() -> new NotFoundException("Заявка не найдена"));
        if (!current.equals(block ? "active" : "blocked")) throw new ConflictException("Недопустимый статус заявки");
        if (!block && db.sql("""
                SELECT EXISTS(
                    SELECT FROM requests r LEFT JOIN users u ON u.id=r.owner_user_id
                    LEFT JOIN organizations o ON o.id=r.owner_org_id
                    WHERE r.id=? AND (u.blocked_at IS NOT NULL OR o.blocked_at IS NOT NULL OR r.deadline_at<=now())
                )
                """).param(id).query(Boolean.class).single()) {
            throw new ConflictException("Владелец заблокирован или срок истёк");
        }
        try {
            db.sql("UPDATE requests SET status=CAST(? AS request_status),blocked_reason=?,updated_at=now() WHERE id=?")
                    .param(block ? "blocked" : "active").param(block ? reason : null).param(id).update();
        } catch (DuplicateKeyException ex) {
            throw new ConflictException("Позиция уже в другой продаже");
        }
        return db.sql(REQUESTS + " WHERE r.id=?").param(id).query(RequestInfo.class).single();
    }

    private static final String USER_FIELDS =
            "id,email,full_name,phone,is_admin,blocked_at,blocked_by,blocked_reason,created_at";

    public List<UserInfo> users() {
        return db.sql("SELECT " + USER_FIELDS + " FROM users ORDER BY created_at DESC,id").query(UserInfo.class).list();
    }

    public UserInfo moderateUser(UUID id, UUID admin, boolean block, String reason) {
        boolean blocked = db.sql("SELECT blocked_at IS NOT NULL FROM users WHERE id=? FOR UPDATE")
                .param(id).query(Boolean.class).optional().orElseThrow(() -> new NotFoundException("Пользователь не найден"));
        if (block == blocked) throw new ConflictException("Статус пользователя уже установлен");
        UserInfo user = db.sql("""
                UPDATE users SET blocked_at=CASE WHEN ? THEN now() END,blocked_by=?,blocked_reason=?,updated_at=now()
                WHERE id=? RETURNING
                """ + USER_FIELDS).param(block).param(block ? admin : null).param(block ? reason : null)
                .param(id).query(UserInfo.class).single();
        if (block) {
            db.sql("""
                    UPDATE requests SET status='blocked',blocked_reason=?,updated_at=now()
                    WHERE owner_user_id=? AND kind='sell' AND status='active'
                    """).param(reason).param(id).update();
        }
        return user;
    }

    public List<Complaint> complaints(String status) {
        return db.sql("""
                SELECT * FROM complaints WHERE :status='all' OR status::text=:status ORDER BY created_at DESC,id
                """).param("status", status).query(Complaint.class).list();
    }

    public Complaint decide(UUID id, UUID admin, boolean resolve, String resolution) {
        String status = db.sql("SELECT status FROM complaints WHERE id=? FOR UPDATE").param(id)
                .query(String.class).optional().orElseThrow(() -> new NotFoundException("Жалоба не найдена"));
        if (!status.equals("new") && !status.equals("in_review")) throw new ConflictException("Жалоба уже закрыта");
        return db.sql("""
                UPDATE complaints SET status=CAST(? AS complaint_status),handled_by=?,handled_at=now(),resolution=?
                WHERE id=? RETURNING *
                """).param(resolve ? "resolved" : "rejected").param(admin).param(resolution).param(id)
                .query(Complaint.class).single();
    }
}

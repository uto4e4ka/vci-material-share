package com.vci_material_share.vci_material_share.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import com.vci_material_share.vci_material_share.domain.User;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, UUID>{
    @Query(value = "SELECT id FROM users WHERE id=:id AND blocked_at IS NULL FOR SHARE", nativeQuery = true)
    Optional<UUID> lockActive(UUID id);

    @Modifying(clearAutomatically = true)
    @Query(value = "UPDATE users SET full_name = :name, phone = :phone, updated_at = now() WHERE id = :id",
            nativeQuery = true)
    void updateProfile(UUID id, String name, String phone);

    boolean existsByEmail(String email);
    boolean existsByPhone(String phone);
    boolean existsByKeycloakId(UUID keycloakId);
    Optional<User> findByKeycloakId(UUID keycloakId);
}

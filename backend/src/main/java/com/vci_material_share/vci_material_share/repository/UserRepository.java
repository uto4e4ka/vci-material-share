package com.vci_material_share.vci_material_share.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.User;
import org.springframework.stereotype.Repository;

@Repository
public interface UserRepository extends JpaRepository<User, UUID>{
    boolean existsByEmail(String email);
    boolean existsByPhone(String phone);
    boolean existsByKeycloakId(UUID keycloakId);
    Optional<User> findByKeycloakId(UUID keycloakId);
}

package com.vci_material_share.vci_material_share.repository;

import com.vci_material_share.vci_material_share.domain.Request;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.UUID;

public interface RequestRepository extends JpaRepository<Request, UUID>, JpaSpecificationExecutor<Request> {
    @Query(value = "SELECT id FROM requests WHERE id=:id FOR UPDATE", nativeQuery = true)
    UUID lockForChange(UUID id);
}

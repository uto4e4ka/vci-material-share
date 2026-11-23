package com.vci_material_share.vci_material_share.repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.vci_material_share.vci_material_share.domain.WarehouseItemPhoto;

public interface WarehouseItemPhotoRepository extends JpaRepository<WarehouseItemPhoto, UUID>{
    List<WarehouseItemPhoto> findAllByItemId(UUID itemId);

    Optional<WarehouseItemPhoto> findByUrl(String url);
}

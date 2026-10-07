package com.vci_material_share.vci_material_share.domain;

import com.vci_material_share.vci_material_share.domain.enum_custom.UserRole;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Table(name="users")
@Entity
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class User {

    @Id
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @Column(name="keycloack_id", nullable = false, unique = true)
    private UUID keycloackId;

    @Column(name="role", nullable = false)
    @Builder.Default
    @Enumerated(EnumType.STRING)
    private UserRole role = UserRole.BOTH;

}

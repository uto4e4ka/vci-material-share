package com.vci_material_share.vci_material_share.domain;

import jakarta.persistence.*;
import liquibase.datatype.core.SmallIntType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.UUID;


@Table(name="lot_photos")
@Entity
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class LotPhoto {

    @Id
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="lot_id", nullable = false)
    private MaterialLot lotId;

    @Column(name="url", nullable = false)
    private String url;

    @Column(name="sort_order")
    @Builder.Default
    private Short sortOrder = 0;

    @Builder.Default
    @Column(name="created_at")
    private OffsetDateTime createdAt = OffsetDateTime.now();

}

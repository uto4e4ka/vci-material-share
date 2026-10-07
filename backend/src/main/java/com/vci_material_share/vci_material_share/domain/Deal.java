package com.vci_material_share.vci_material_share.domain;

import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.PickupMethod;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Table(name="deals")
@Entity
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class Deal {

    @Id
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="lot_id", nullable = false)
    private MaterialLot lotId;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="buyer_id", nullable = false)
    private User buyer;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="seller_id", nullable = false)
    private User seller;

    @Column(name="status", nullable = false)
    @Builder.Default
    @Enumerated(EnumType.STRING)
    private DealStatus status = DealStatus.REQUESTED;

    @Column(name="quantity", precision = 10, scale = 2, nullable = false)
    private BigDecimal quantity;

    @Column(name="unit", nullable = false)
    @Enumerated(EnumType.STRING)
    private Unit unit;

    @Column(name="total_price", precision = 10, scale = 2, nullable = false)
    private BigDecimal totalPrice;

    @Column(name="pickup_method", nullable = false)
    @Enumerated(EnumType.STRING)
    private PickupMethod pickupMethod;

    @Column(name="scheduled_at")
    private OffsetDateTime scheduledAt;

    @Column(name="comment")
    private String comment;

    @Column(name="created_at")
    @Builder.Default
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name="updated_at")
    @Builder.Default
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name="completed_at")
    private OffsetDateTime completedAt;

}

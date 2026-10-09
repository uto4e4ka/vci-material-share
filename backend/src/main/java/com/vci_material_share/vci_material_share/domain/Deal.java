package com.vci_material_share.vci_material_share.domain;

import com.vci_material_share.vci_material_share.domain.enum_custom.DealStatus;
import com.vci_material_share.vci_material_share.domain.enum_custom.PickupMethod;
import com.vci_material_share.vci_material_share.domain.enum_custom.Unit;
import jakarta.persistence.*;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.*;
import jakarta.persistence.*;
import org.antlr.v4.runtime.misc.NotNull;
import org.hibernate.annotations.Check;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Conditional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Table(name = "deals",
        check = {
        @CheckConstraint(name="chk_deals_buyer_not_seller",
                constraint = "buyer_id <> seller_id"),
        @CheckConstraint(name="chk_deals_completed_at", constraint = "(status = 'completed' AND completed_at IS NOT NULL) OR (status <> 'completed' AND completed_at IS NULL)")})
//@Table(name="deals")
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

    @Positive
    @Column(name="quantity", precision = 10, scale = 2, nullable = false)
    private BigDecimal quantity;

    @Column(name="unit", nullable = false)
    @Enumerated(EnumType.STRING)
    private Unit unit;

    @PositiveOrZero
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

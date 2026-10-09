package com.vci_material_share.vci_material_share.domain;

import com.vci_material_share.vci_material_share.domain.enum_custom.*;
import jakarta.persistence.*;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.Type;
import org.hibernate.type.SqlTypes;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.Coordinates;
import org.locationtech.jts.geom.Geometry;
import org.locationtech.jts.geom.Point;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Table(name="material_lots",
        check =
                {
                        @CheckConstraint(name="chk_lots_dimensions_non_negative",
                                constraint = "((length_cm IS NULL OR length_cm >= 0) AND (width_cm IS NULL OR width_cm >= 0) AND (height_cm IS NULL OR height_cm >= 0) AND (weight_kg IS NULL OR weight_kg >= 0) AND (volume_m3 IS NULL OR volume_m3 >= 0))"),
                        @CheckConstraint(name="chk_lots_published_at",
                                constraint = "((status = 'draft' AND published_at IS NULL) OR (status <> 'draft' AND published_at IS NOT NULL))")
                })
//@Table(name="material_lots")
@Entity
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class MaterialLot {

    @Id
    @Builder.Default
    private UUID id = UUID.randomUUID();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="seller_id", nullable = false)
    private User seller;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name="category_id")
    private Category category;

    @Column(name="title", nullable = false)
    private String title;

    @Column(name="description")
    private String description;

    @Column(name="material_type", nullable = false)
    @Enumerated(EnumType.STRING)
    private MaterialType materialType;

    @Column(name="condition", nullable = false)
    @Enumerated(EnumType.STRING)
    private LotCondition lotCondition;

    @Positive
    @Column(name="quantity", precision = 10, scale = 2, nullable = false)
    private BigDecimal quantity;

    @Column(name="unit", nullable = false)
    @Enumerated(EnumType.STRING)
    private Unit unit;

    @Column(name="length_cm", precision = 10, scale = 2)
    private BigDecimal lengthCm;

    @Column(name="width_cm", precision = 10, scale = 2)
    private BigDecimal widthCm;

    @Column(name="height_cm", precision = 10, scale = 2)
    private BigDecimal heightCm;

    @Column(name="weight_kg", precision = 10, scale = 2)
    private BigDecimal weightKg;

    @Column(name="volume_m3", precision = 10, scale = 2)
    private BigDecimal volumeM3;

    @PositiveOrZero
    @Column(name="price_per_unit", precision = 10, scale = 2, nullable = false)
    private BigDecimal priceUnit;

    @Column(name="location", nullable = false)
    @JdbcTypeCode(SqlTypes.GEOGRAPHY)
    private Point location;
    //private Coordinates location;

    @Column(name="storage_conditions")
    private String storageConditions;

    @Column(name="pickup_available")
    @Builder.Default
    private Boolean pickupAvailable = true;

    @Column(name="delivery_available")
    @Builder.Default
    private Boolean deliveryAvailable = false;

    @Enumerated(EnumType.STRING)
    @Column(name="vehicle_type_recommended")
    private VehicleType vehicleType;

    @Column(name="loading_required")
    @Builder.Default
    private Boolean loadingRequired = false;

    @Column(name="unloading_required")
    @Builder.Default
    private Boolean unloadingRequired = false;

    @Enumerated(EnumType.STRING)
    @Column(name="status", nullable = false)
    @Builder.Default
    private LotStatus lotStatus = LotStatus.DRAFT;

    @Column(name="published_at")
    private OffsetDateTime publishedAt;

    @Column(name="created_at")
    @Builder.Default
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name="updated_at")
    @Builder.Default
    private OffsetDateTime updatedAt = OffsetDateTime.now();
}

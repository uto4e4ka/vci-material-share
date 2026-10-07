package com.vci_material_share.vci_material_share.domain;

import com.vci_material_share.vci_material_share.domain.enum_custom.*;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.Coordinates;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

@Table(name="material_lots")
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

    @Column(name="price_per_unit", precision = 10, scale = 2, nullable = false)
    private BigDecimal priceUnit;

    @Column(name="location", nullable = false)
    private Coordinates location;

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

package com.vci_material_share.vci_material_share.domain;

import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@AllArgsConstructor 
@NoArgsConstructor 
@Builder 
@Getter 
@Setter 
@Embeddable 
@EqualsAndHashCode 
public class OrganizationMemberId {
    @Column (name = "organization_id")
    private UUID organizationId;

    @Column(name = "user_id")
    private UUID userId;
}
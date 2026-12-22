package com.vci_material_share.vci_material_share.secure;

import java.util.UUID;

/** Автор операции и ровно один владелец, определённый сервером. */
public record OwnerContext(UUID actorId, UUID orgId, boolean admin) {
    public UUID userId() {
        return orgId == null ? actorId : null;
    }

    public boolean owns(UUID user, UUID organization) {
        return orgId == null ? actorId.equals(user) : orgId.equals(organization);
    }
}

package com.vci_material_share.vci_material_share.common.utils;

import java.util.List;
import java.util.Map;

import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.UserRepresentation;

import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;

public class CreateKeycloakUserUtil {
    public static UserRepresentation createKcUser(RegisterRequest request){
        UserRepresentation kcUser = new UserRepresentation();
        kcUser.setEnabled(true);
        kcUser.setEmail(request.getEmail());
        kcUser.setUsername(request.getEmail());
        kcUser.setEmailVerified(false);
        kcUser.setAttributes(Map.of("fullName", List.of(request.getFullName())));

        CredentialRepresentation password = new CredentialRepresentation();
        password.setType(CredentialRepresentation.PASSWORD);
        password.setValue(request.getPassword());
        password.setTemporary(false);
        kcUser.setCredentials(List.of(password));

        return kcUser;
    }
}

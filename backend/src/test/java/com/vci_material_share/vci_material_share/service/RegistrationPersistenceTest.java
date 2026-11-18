package com.vci_material_share.vci_material_share.service;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class RegistrationPersistenceTest {
    @Autowired private RegistrationService service;

    @Test
    void databaseGeneratedCreatedAtIsAvailableInRegistrationResponse() {
        var request = new RegisterRequest();
        var keycloakId = UUID.randomUUID().toString();
        request.setFullName("Registration regression test");
        request.setPhone("+79990000000");
        var response = service.register(request, keycloakId, keycloakId + "@example.invalid");
        assertNotNull(response.getId());
        assertNotNull(OffsetDateTime.parse(response.getCreatedAt()));
    }
}

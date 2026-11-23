package com.vci_material_share.vci_material_share.service;

import com.vci_material_share.vci_material_share.common.exception.ValidationException;
import com.vci_material_share.vci_material_share.domain.User;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RegistrationServiceTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private RegistrationService registrationService;

    @Test
    void testRegister_Success() {
        // Arrange
        RegisterRequest request = new RegisterRequest();
        request.setPhone("+79001234567");

        String email = "test@example.com";
        UUID keycloakUuid = UUID.randomUUID();

        when(userRepository.existsByEmail(email)).thenReturn(false);
        when(userRepository.existsByPhone(request.getPhone())).thenReturn(false);

        User savedUser = new User();
        savedUser.setId(UUID.randomUUID());
        savedUser.setEmail(email);
        savedUser.setPhone(request.getPhone());
        savedUser.setKeycloakId(keycloakUuid);

        // !!! ДОБАВЬТЕ ЭТИ СТРОКИ !!!
        savedUser.setCreatedAt(java.time.OffsetDateTime.now());
        savedUser.setUpdatedAt(java.time.OffsetDateTime.now());
        // Если в User есть fullName, его тоже лучше заполнить, так как он NOT NULL в БД
        // savedUser.setFullName("Test User");

        when(userRepository.saveAndFlush(any(User.class))).thenReturn(savedUser);

        // Act
        UserDto result = registrationService.register(request, keycloakUuid.toString(), email);

        // Assert
        assertNotNull(result);
        assertEquals(email, result.getEmail());
        assertEquals(savedUser.getId().toString(), result.getId());
        assertEquals(savedUser.getCreatedAt().toString(), result.getCreatedAt());
        verify(userRepository, times(1)).saveAndFlush(any(User.class));
    }

    @Test
    void testRegister_EmailAlreadyExists() {
        RegisterRequest request = new RegisterRequest();
        request.setPhone("+79001234567");
        String email = "exists@example.com";

        when(userRepository.existsByEmail(email)).thenReturn(true);

        ValidationException exception = assertThrows(ValidationException.class, () -> {
            registrationService.register(request, UUID.randomUUID().toString(), email);
        });

        assertTrue(exception.getMessage().contains("already exists"));
        verify(userRepository, never()).saveAndFlush(any(User.class));
    }

    @Test
    void testRegister_PhoneAlreadyExists() {
        RegisterRequest request = new RegisterRequest();
        request.setPhone("+79001234567");
        String email = "new@example.com";

        when(userRepository.existsByEmail(email)).thenReturn(false);
        when(userRepository.existsByPhone(request.getPhone())).thenReturn(true);

        ValidationException exception = assertThrows(ValidationException.class, () -> {
            registrationService.register(request, UUID.randomUUID().toString(), email);
        });

        assertTrue(exception.getMessage().contains("already exists"));
        verify(userRepository, never()).saveAndFlush(any(User.class));
    }
}
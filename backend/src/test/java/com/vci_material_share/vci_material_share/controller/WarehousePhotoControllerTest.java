package com.vci_material_share.vci_material_share.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.vci_material_share.vci_material_share.common.GlobalExceptionHandler;
import com.vci_material_share.vci_material_share.secure.UserAccessValidator;
import com.vci_material_share.vci_material_share.service.WarehousePhotoService;

class WarehousePhotoControllerTest {

    private WarehousePhotoService warehousePhotoService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        warehousePhotoService = mock(WarehousePhotoService.class);
        UserAccessValidator userAccessValidator = mock(UserAccessValidator.class);

        mockMvc = MockMvcBuilders
                .standaloneSetup(new WarehousePhotoController(warehousePhotoService, userAccessValidator))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void jsonContentTypeReturnsBadRequestInsteadOfServerError() throws Exception {
        mockMvc.perform(post("/api/v1/warehouse/photos")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"file\":\"not-a-multipart-request\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_CONTENT_TYPE"));

        verifyNoInteractions(warehousePhotoService);
    }

    @Test
    void formUrlEncodedContentTypeReturnsBadRequest() throws Exception {
        mockMvc.perform(post("/api/v1/warehouse/photos")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .param("file", "not-a-multipart-request"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_CONTENT_TYPE"));

        verifyNoInteractions(warehousePhotoService);
    }
}

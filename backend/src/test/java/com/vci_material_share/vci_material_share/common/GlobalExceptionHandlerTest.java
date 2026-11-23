package com.vci_material_share.vci_material_share.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartException;

import com.vci_material_share.vci_material_share.common.response.ErrorResponse;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void multipartExceptionReturnsBadRequestWithClientErrorBody() {
        MultipartException ex = new MultipartException("Current request is not a multipart request");

        ResponseEntity<ErrorResponse> response = handler.handleMultipartException(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("INVALID_CONTENT_TYPE", response.getBody().getError());
        assertEquals("Запрос должен быть multipart/form-data с файлом в поле 'file'.",
                response.getBody().getMessage());
    }

    @Test
    void malformedMultipartBodyAlsoReturnsBadRequest() {
        MultipartException ex = new MultipartException(
                "Failed to parse multipart servlet request",
                new IllegalStateException("Missing boundary"));

        ResponseEntity<ErrorResponse> response = handler.handleMultipartException(ex);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("INVALID_CONTENT_TYPE", response.getBody().getError());
        assertEquals("Запрос должен быть multipart/form-data с файлом в поле 'file'.",
                response.getBody().getMessage());
    }
}

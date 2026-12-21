package com.vci_material_share.vci_material_share.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController 
@RequestMapping("/api/v1")
@Tag(name = "Служебные", description = "Проверка доступности приложения")
public class HealthController {

    @GetMapping("/health")
    @Operation(summary = "Проверка здоровья", description = "Публичный endpoint без авторизации. Возвращает "
            + "строку OK; используется healthcheck'ами стенда.")
    @ApiResponse(responseCode = "200", description = "Приложение доступно", content = @Content(
            mediaType = "text/plain", schema = @Schema(type = "string", example = "OK")))
    public String health(){
        return "OK";
    }
}

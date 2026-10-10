package com.vci_material_share.vci_material_share.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController 
@RequestMapping("/api/v1")
public class HealthController {

    @PreAuthorize("hasRole('admin')")
    @GetMapping("/health")
    public String health(){
        return "OK";
    }
}

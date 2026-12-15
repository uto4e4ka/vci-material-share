package com.vci_material_share.vci_material_share;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@EnableScheduling
@SpringBootApplication
public class VciMaterialShareApplication {

	public static void main(String[] args) {
		SpringApplication.run(VciMaterialShareApplication.class, args);
	}
}

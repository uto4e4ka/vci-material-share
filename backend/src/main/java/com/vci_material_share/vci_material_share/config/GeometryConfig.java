package com.vci_material_share.vci_material_share.config;

import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration 
public class GeometryConfig {

    @Bean 
    public GeometryFactory geometryFactory() {
        // SRID 4326 — стандартная система координат WGS84 (широта/долгота)
        return new GeometryFactory(new PrecisionModel(), 4326);
    }
}

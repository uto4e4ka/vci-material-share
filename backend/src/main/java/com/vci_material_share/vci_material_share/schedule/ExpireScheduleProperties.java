package com.vci_material_share.vci_material_share.schedule;

import lombok.*;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Setter
@Getter
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Component
@ConfigurationProperties(prefix = "app.requests.expire-schedule")
public class ExpireScheduleProperties {
    private String cron = "0 * * * * *";
    private String zone = "UTC";
}

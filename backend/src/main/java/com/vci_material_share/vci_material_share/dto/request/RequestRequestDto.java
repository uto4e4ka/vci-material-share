package com.vci_material_share.vci_material_share.dto.request;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = false)
public class RequestRequestDto {
    @NotBlank
    private String kind;
    @JsonProperty("deadline_at")
    private String deadlineAt;
    @JsonProperty("desired_date")
    private String desiredDate;
    @JsonProperty("desired_time")
    private String desiredTime;
    @NotNull
    @JsonProperty("pickup_available")
    private Boolean pickupAvailable;
    @NotNull
    @JsonProperty("delivery_available")
    private Boolean deliveryAvailable;
    @Valid
    @NotNull
    private List<RequestItemRequestDto> items;
}

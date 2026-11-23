package com.vci_material_share.vci_material_share.controller;

import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.common.exception.ValidationException;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.MeResponse;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.service.RegistrationService;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {
    private final RegistrationService registrationService;
    private final RestTemplate restTemplate;

    @Value("${keycloak.server-url}")
    private String keycloakServerUrl;
    @Value("${keycloak.realm}")
    private String realm;
    @Value("${keycloak.client-id}")
    private String clientId;
    @Value("${keycloak.client-secret}")
    private String clientSecret;

    @Value("${app.frontend.callback-uri:http://localhost:3000/callback}")
    private String frontendCallbackUri;
    @Value("${app.cookie.secure:false}")
    private boolean cookieSecure;
    @Value("${app.cookie.same-site:Lax}")
    private String cookieSameSite;
    @Value("${app.cookie.access-max-age:300}")
    private int accessMaxAge;
    @Value("${app.cookie.refresh-max-age:1800}")
    private int refreshMaxAge;


    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto register(@Valid @RequestBody RegisterRequest request, @AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) {
            log.warn("Registration rejected: JWT is missing");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Отсутствует токен");
        }
        String keycloakId = jwt.getSubject();
        if (keycloakId == null || keycloakId.isBlank()) {
            log.warn("Registration rejected: JWT does not contain a subject");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Токен не содержит sub");
        }
        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            log.warn("Registration rejected: JWT does not contain an email claim (keycloakId='{}')", keycloakId);
            throw new ValidationException("Токен не содержит email — проверьте scope в Keycloak");
        }
        return registrationService.register(request, keycloakId, email);
    }

    @GetMapping("/me")
    public MeResponse me(@AuthenticationPrincipal Jwt jwt) {
        if (jwt == null || jwt.getSubject() == null) {
            log.warn("Current user request rejected: JWT is missing or has no subject");
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Не авторизован");
        }
        var user = registrationService.findByKeycloakId(jwt.getSubject());
        return MeResponse.builder()
                .email(jwt.getClaimAsString("email"))
                .name(jwt.getClaimAsString("name"))
                .registered(user.isPresent())
                .user(user.orElse(null))
                .build();
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = "REFRESH_TOKEN", required = false) String refreshToken,
            HttpServletResponse response) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            // Завершаем сессию в Keycloak, чтобы refresh-токен больше нельзя было использовать
            MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
            params.add("client_id", clientId);
            params.add("client_secret", clientSecret);
            params.add("refresh_token", refreshToken);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
            try {
                restTemplate.postForEntity(
                        keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/logout",
                        new HttpEntity<>(params, headers),
                        Void.class);
            } catch (Exception ex) {
                log.warn("Keycloak logout failed: {}", ex.getMessage());
            }
        }

        addCookie(response, "ACCESS_TOKEN", "", 0);
        addCookie(response, "REFRESH_TOKEN", "", 0);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/callback")
    public ResponseEntity<Void> callback(@RequestParam("code") String code, HttpServletResponse response) {
        String tokenUri = keycloakServerUrl + "/realms/" + realm + "/protocol/openid-connect/token";

        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        params.add("grant_type", "authorization_code");
        params.add("code", code);
        params.add("client_id", clientId);
        params.add("client_secret", clientSecret);
        params.add("redirect_uri", frontendCallbackUri); // --- ИЗ КОНФИГА ---

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(params, headers);

        ResponseEntity<Map<String, Object>> resp;
        try {
            resp = restTemplate.exchange(
                    tokenUri,
                    HttpMethod.POST,
                    request,
                    new ParameterizedTypeReference<>() {
                    });
        } catch (Exception ex) {
            log.error("Failed to exchange authorization code for tokens at '{}'", tokenUri, ex);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Не удалось обменять code на токены", ex);
        }

        Map<String, Object> body = resp.getBody();
        if (resp.getStatusCode().isError() || body == null || body.get("access_token") == null) {
            log.warn("Keycloak token response does not contain access_token (status={})", resp.getStatusCode());
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Keycloak не вернул access_token");
        }

        String accessToken = (String) body.get("access_token");
        Object refreshTokenObj = body.get("refresh_token");
        String refreshToken = refreshTokenObj != null ? refreshTokenObj.toString() : null;

        addCookie(response, "ACCESS_TOKEN", accessToken, accessMaxAge);
        if (refreshToken != null) {
            addCookie(response, "REFRESH_TOKEN", refreshToken, refreshMaxAge);
        }

        return ResponseEntity.ok().build();
    }

    private void addCookie(HttpServletResponse response, String name, String value, int maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/")
                .sameSite(cookieSameSite)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
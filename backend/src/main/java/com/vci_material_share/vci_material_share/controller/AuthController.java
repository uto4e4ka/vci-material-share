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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import com.vci_material_share.vci_material_share.common.exception.ValidationException;
import com.vci_material_share.vci_material_share.common.response.ErrorResponse;
import com.vci_material_share.vci_material_share.common.response.ValidationErrorResponse;
import com.vci_material_share.vci_material_share.config.OpenApiConfig;
import com.vci_material_share.vci_material_share.dto.UserDto;
import com.vci_material_share.vci_material_share.dto.auth.MeResponse;
import com.vci_material_share.vci_material_share.dto.auth.RegisterRequest;
import com.vci_material_share.vci_material_share.service.RegistrationService;
import com.vci_material_share.vci_material_share.service.ProfileService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Авторизация", description = "Вход через Keycloak (cookie-сессия), регистрация профиля и текущий пользователь")
public class AuthController {
    private final RegistrationService registrationService;
    private final ProfileService profileService;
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
    @SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
    @Operation(summary = "Зарегистрировать профиль", description = "Создаёт локальную учётную запись по JWT из "
            + "cookie ACCESS_TOKEN. Email и Keycloak ID берутся из claims email/sub и в теле не передаются. "
            + "Повторная регистрация, а также уже занятые email или телефон возвращают 409; отсутствие email "
            + "в JWT — также 409. Недопустимые поля тела и неизвестные поля (fail-on-unknown-properties) — 400.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Профиль создан", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = UserDto.class))),
            @ApiResponse(responseCode = "400",
                    description = "Ошибка валидации full_name/phone, неверный UUID в sub или неизвестное поле "
                            + "в теле", content = @Content(mediaType = "application/json",
                            schema = @Schema(oneOf = { ErrorResponse.class, ValidationErrorResponse.class }))),
            @ApiResponse(responseCode = "401", description = "Нет JWT или в нём отсутствует sub", content = @Content),
            @ApiResponse(responseCode = "409",
                    description = "Пользователь уже зарегистрирован, email или телефон занят, либо в JWT нет email",
                    content = @Content(mediaType = "application/json",
                            schema = @Schema(implementation = ErrorResponse.class)))
    })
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

    @PatchMapping("/me")
    @SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
    @Operation(summary = "Изменить ФИО и телефон текущего пользователя")
    @ApiResponse(responseCode = "409", description = "Телефон уже занят")
    public UserDto updateProfile(@Valid @RequestBody RegisterRequest request, @AuthenticationPrincipal Jwt jwt) {
        return profileService.update(jwt, request);
    }

    @GetMapping("/me")
    @SecurityRequirement(name = OpenApiConfig.SECURITY_SCHEME)
    @Operation(summary = "Текущий пользователь", description = "Возвращает email/name из JWT и локальный профиль, "
            + "если он зарегистрирован. registered=false означает, что вход через Keycloak выполнен, но профиль "
            + "ещё не создан (нужен POST /auth/register).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Состояние текущего пользователя", content = @Content(
                    mediaType = "application/json", schema = @Schema(implementation = MeResponse.class))),
            @ApiResponse(responseCode = "401", description = "Нет JWT или в нём отсутствует sub", content = @Content)
    })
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
    @SecurityRequirements
    @Operation(summary = "Выйти из системы", description = "Публичный endpoint: если есть cookie REFRESH_TOKEN, "
            + "завершает сессию в Keycloak (ошибка Keycloak не блокирует выход). В любом случае очищает cookie "
            + "ACCESS_TOKEN и REFRESH_TOKEN. JWT не требуется.")
    @ApiResponse(responseCode = "204", description = "Cookies очищены, сессия Keycloak завершена, если был refresh "
            + "token", headers = {
                    @Header(name = "Set-Cookie", description = "ACCESS_TOKEN=; Max-Age=0, REFRESH_TOKEN=; Max-Age=0")
            })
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
    @SecurityRequirements
    @Operation(summary = "Обменять authorization code на токены", description = "Публичный endpoint: обменивает "
            + "одноразовый code Keycloak на токены и выставляет httpOnly-cookie ACCESS_TOKEN (и REFRESH_TOKEN, "
            + "если Keycloak его вернул). Токены в теле ответа не возвращаются. code передаётся в query. "
            + "Ошибка обмена или отсутствие access_token в ответе Keycloak — 401.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Токены сохранены в cookies", headers = {
                    @Header(name = "Set-Cookie", description = "ACCESS_TOKEN=<jwt>; HttpOnly; SameSite=Lax; "
                            + "Max-Age из AUTH_ACCESS_MAX_AGE (по умолчанию 300); REFRESH_TOKEN=<token> — если Keycloak "
                            + "его вернул")
            }),
            @ApiResponse(responseCode = "400", description = "Не передан обязательный query-параметр code"),
            @ApiResponse(responseCode = "401",
                    description = "Code не обменян на токены или Keycloak не вернул access_token", content = @Content)
    })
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

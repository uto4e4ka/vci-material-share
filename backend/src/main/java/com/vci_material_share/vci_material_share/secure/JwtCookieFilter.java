package com.vci_material_share.vci_material_share.secure;

import java.io.IOException;
import java.time.Duration;
import java.util.Collection;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

@Slf4j
public class JwtCookieFilter extends OncePerRequestFilter {
    public static final String ACCESS_COOKIE = "ACCESS_TOKEN";
    public static final String REFRESH_COOKIE = "REFRESH_TOKEN";

    private final JwtDecoder jwtDecoder;
    private final RestTemplate restTemplate;

    private final String tokenUri;
    private final String clientId;
    private final String clientSecret;

    private final boolean cookieSecure;
    private final String cookieSameSite;
    private final int accessMaxAge;
    private final int refreshMaxAge;

    public JwtCookieFilter(JwtDecoder jwtDecoder,
            RestTemplate restTemplate,
            String tokenUri,
            String clientId,
            String clientSecret,
            boolean cookieSecure,
            String cookieSameSite,
            int accessMaxAge,
            int refreshMaxAge) {
        this.jwtDecoder = jwtDecoder;
        this.restTemplate = restTemplate;
        this.tokenUri = tokenUri;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.cookieSecure = cookieSecure;
        this.cookieSameSite = cookieSameSite;
        this.accessMaxAge = accessMaxAge;
        this.refreshMaxAge = refreshMaxAge;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        SecurityContextHolder.clearContext();
        String accessToken = getCookieValue(request, ACCESS_COOKIE);
        String refreshToken = getCookieValue(request, REFRESH_COOKIE);

        if (accessToken != null) {
            try {
                Jwt jwt = jwtDecoder.decode(accessToken);
                setAuthentication(jwt);
            } catch (JwtException e) {
                log.debug("Access token invalid/expired: {}", e.getMessage());
                tryRefresh(refreshToken, response);
            }
        } else if (refreshToken != null) {
            tryRefresh(refreshToken, response);
        }

        chain.doFilter(request, response);
    }

    private void tryRefresh(String refreshToken, HttpServletResponse response) {
        if (refreshToken == null) {
            clearAuthCookies(response);
            return;
        }
        try {
            Map<String, Object> newTokens = refreshTokens(refreshToken);
            if (newTokens == null || newTokens.get("access_token") == null) {
                clearAuthCookies(response);
                return;
            }
            String newAccess = (String) newTokens.get("access_token");
            Object newRefreshObj = newTokens.get("refresh_token");
            String newRefresh = newRefreshObj != null ? newRefreshObj.toString() : null;

            writeCookie(response, ACCESS_COOKIE, newAccess, accessMaxAge);
            if (newRefresh != null) {
                writeCookie(response, REFRESH_COOKIE, newRefresh, refreshMaxAge);
            }

            Jwt newJwt = jwtDecoder.decode(newAccess);
            setAuthentication(newJwt);
        } catch (Exception ex) {
            log.warn("Failed to refresh token: {}", ex.getMessage());
            clearAuthCookies(response);
        }
    }

    private void setAuthentication(Jwt jwt) {
        var auth = new JwtAuthenticationToken(jwt, extractAuthorities(jwt));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    private void writeCookie(HttpServletResponse response, String name, String value, int maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(cookieSecure)
                .path("/")
                .sameSite(cookieSameSite)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private void clearAuthCookies(HttpServletResponse response) {
        writeCookie(response, ACCESS_COOKIE, "", 0);
        writeCookie(response, REFRESH_COOKIE, "", 0);
    }

    private Map<String, Object> refreshTokens(String refreshToken) {
        MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
        params.add("grant_type", "refresh_token");
        params.add("refresh_token", refreshToken);
        params.add("client_id", clientId);
        params.add("client_secret", clientSecret);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        HttpEntity<MultiValueMap<String, String>> entity = new HttpEntity<>(params, headers);

        ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                tokenUri,
                HttpMethod.POST,
                entity,
                new ParameterizedTypeReference<>() {
                });
        return response.getBody();
    }

    private Collection<SimpleGrantedAuthority> extractAuthorities(Jwt jwt) {
        Set<String> roles = new HashSet<>();

        Map<String, Object> realmAccess = jwt.getClaim("realm_access");
        if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> realmRoles) {
            realmRoles.forEach(r -> roles.add(String.valueOf(r)));
        }

        Map<String, Object> resourceAccess = jwt.getClaim("resource_access");
        if (resourceAccess != null) {
            resourceAccess.values().forEach(clientAccess -> {
                if (clientAccess instanceof Map<?, ?> ca &&
                        ca.get("roles") instanceof Collection<?> clientRoles) {
                    clientRoles.forEach(r -> roles.add(String.valueOf(r)));
                }
            });
        }

        return roles.stream()
                .map(r -> new SimpleGrantedAuthority("ROLE_" + r))
                .collect(Collectors.toSet());
    }

    private String getCookieValue(HttpServletRequest request, String name) {
        if (request.getCookies() == null)
            return null;
        return Stream.of(request.getCookies())
                .filter(c -> name.equals(c.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElse(null);
    }
}
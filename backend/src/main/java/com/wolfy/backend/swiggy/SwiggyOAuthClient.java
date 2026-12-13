package com.wolfy.backend.swiggy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.config.SwiggyMcpProperties;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;

@Service
public class SwiggyOAuthClient {

    private static final Logger log = LoggerFactory.getLogger(SwiggyOAuthClient.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final SwiggyMcpProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public SwiggyOAuthClient(SwiggyMcpProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(properties.getConnectTimeoutMs()))
                .build();
    }

    public String generateCodeVerifier() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public String computeS256Challenge(String codeVerifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(codeVerifier.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }

    public String generateStateToken() {
        byte[] bytes = new byte[24];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public OAuthServerMetadata fetchAuthorizationServerMetadata() {
        String base = normalizedAuthBase();
        HttpRequest request = HttpRequest.newBuilder(URI.create(base + "/.well-known/oauth-authorization-server"))
                .timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
                .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                .GET()
                .build();
        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                JsonNode node = objectMapper.readTree(response.body());
                return new OAuthServerMetadata(
                        textOrDefault(node, "authorization_endpoint", base + "/auth/authorize"),
                        textOrDefault(node, "token_endpoint", base + "/auth/token"),
                        textOrDefault(node, "registration_endpoint", base + "/auth/register"),
                        base + "/auth/logout"
                );
            }
        } catch (Exception exception) {
            log.debug("OAuth metadata discovery fell back to documented Swiggy endpoints: {}", exception.getMessage());
        }
        return new OAuthServerMetadata(
                base + "/auth/authorize",
                base + "/auth/token",
                base + "/auth/register",
                base + "/auth/logout"
        );
    }

    public String registerDynamicClient(String redirectUri, String clientName) {
        OAuthServerMetadata metadata = fetchAuthorizationServerMetadata();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("client_name", clientName);
        body.put("redirect_uris", List.of(redirectUri));
        body.put("grant_types", List.of("authorization_code", "refresh_token"));
        body.put("response_types", List.of("code"));
        body.put("token_endpoint_auth_method", "none");

        JsonNode node = postJson(metadata.registrationEndpoint(), body, null);
        String clientId = node.path("client_id").asText("");
        if (clientId.isBlank()) {
            throw SwiggyMcpException.upstream(
                    HttpStatus.BAD_GATEWAY,
                    "SWIGGY_DCR_FAILED",
                    "Swiggy OAuth dynamic client registration did not return a client_id");
        }
        return clientId;
    }

    public String buildAuthorizationUrl(
            String authorizationEndpoint,
            String clientId,
            String redirectUri,
            String codeChallenge,
            String state,
            String scope) {
        String separator = authorizationEndpoint.contains("?") ? "&" : "?";
        return authorizationEndpoint + separator
                + "response_type=code"
                + "&client_id=" + encode(clientId)
                + "&redirect_uri=" + encode(redirectUri)
                + "&code_challenge=" + encode(codeChallenge)
                + "&code_challenge_method=S256"
                + "&state=" + encode(state)
                + "&scope=" + encode(scope);
    }

    public SwiggyTokenPair exchangeAuthorizationCode(
            String code,
            String codeVerifier,
            String clientId,
            String redirectUri) {
        OAuthServerMetadata metadata = fetchAuthorizationServerMetadata();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("grant_type", "authorization_code");
        body.put("code", code);
        body.put("code_verifier", codeVerifier);
        body.put("client_id", clientId);
        body.put("redirect_uri", redirectUri);

        JsonNode node = postJson(metadata.tokenEndpoint(), body, null);
        return parseTokenResponse(node);
    }

    public SwiggyTokenPair refreshAccessToken(String refreshToken) {
        OAuthServerMetadata metadata = fetchAuthorizationServerMetadata();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("grant_type", "refresh_token");
        body.put("refresh_token", refreshToken);

        JsonNode node = postJson(metadata.tokenEndpoint(), body, null);
        return parseTokenResponse(node);
    }

    public void revokeSession(String accessToken) {
        if (accessToken == null || accessToken.isBlank()) {
            return;
        }
        OAuthServerMetadata metadata = fetchAuthorizationServerMetadata();
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(metadata.logoutEndpoint()))
                    .timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .POST(HttpRequest.BodyPublishers.noBody())
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 400 && response.statusCode() != 401 && response.statusCode() != 419) {
                log.warn("Swiggy logout returned HTTP {}", response.statusCode());
            }
        } catch (Exception exception) {
            log.warn("Swiggy logout call failed (local tokens still cleared): {}", exception.getMessage());
        }
    }

    private JsonNode postJson(String url, Map<String, Object> payload, String bearerToken) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .header(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
                    .POST(HttpRequest.BodyPublishers.ofString(json));
            if (bearerToken != null && !bearerToken.isBlank()) {
                builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken);
            }
            HttpResponse<String> response = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            JsonNode bodyNode = response.body() != null && !response.body().isBlank()
                    ? safeReadTree(response.body())
                    : objectMapper.createObjectNode();

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return bodyNode;
            }

            String oauthErr = bodyNode.path("error").asText("");
            String errDesc = bodyNode.path("error_description").asText(
                    bodyNode.path("message").asText("Swiggy OAuth request failed with HTTP " + response.statusCode()));

            if (response.statusCode() == 400 && ("invalid_grant".equals(oauthErr) || "invalid_request".equals(oauthErr))) {
                throw new SwiggyMcpException(HttpStatus.UNAUTHORIZED, "SWIGGY_OAUTH_" + oauthErr.toUpperCase(),
                        errDesc, null, null, null);
            }
            if (response.statusCode() == 401 || response.statusCode() == 419) {
                throw SwiggyMcpException.authExpired(errDesc);
            }
            if (response.statusCode() == 429) {
                throw SwiggyMcpException.rateLimited("Swiggy OAuth rate limited", parseRetryAfter(response));
            }
            throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_OAUTH_ERROR", errDesc);
        } catch (HttpTimeoutException timeout) {
            throw SwiggyMcpException.upstream(HttpStatus.GATEWAY_TIMEOUT, "SWIGGY_OAUTH_TIMEOUT",
                    "Timed out waiting for Swiggy OAuth server");
        } catch (IOException ioException) {
            throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_OAUTH_UNREACHABLE",
                    "Unable to reach Swiggy OAuth server");
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_OAUTH_INTERRUPTED",
                    "Swiggy OAuth request was interrupted");
        }
    }

    private SwiggyTokenPair parseTokenResponse(JsonNode node) {
        String accessToken = node.path("access_token").asText("");
        if (accessToken.isBlank()) {
            throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_INVALID_TOKEN_RESPONSE",
                    "Swiggy OAuth token response did not include an access_token");
        }
        String refreshToken = node.path("refresh_token").asText("");
        long expiresIn = node.path("expires_in").asLong(432000L);
        String scope = node.path("scope").asText(properties.getScope());
        return new SwiggyTokenPair(accessToken, refreshToken.isBlank() ? null : refreshToken, expiresIn, scope);
    }

    private JsonNode safeReadTree(String raw) {
        try {
            return objectMapper.readTree(raw);
        } catch (IOException ignored) {
            return objectMapper.createObjectNode();
        }
    }

    private Long parseRetryAfter(HttpResponse<?> response) {
        return response.headers().firstValue("Retry-After")
                .map(val -> {
                    try {
                        return Long.parseLong(val.trim());
                    } catch (NumberFormatException ignored) {
                        return 5L;
                    }
                })
                .orElse(5L);
    }

    private String normalizedAuthBase() {
        String base = properties.getAuthBaseUrl().trim();
        return base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    }

    private String textOrDefault(JsonNode node, String field, String fallback) {
        String value = node.path(field).asText("");
        return value.isBlank() ? fallback : value;
    }

    private String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public record OAuthServerMetadata(
            String authorizationEndpoint,
            String tokenEndpoint,
            String registrationEndpoint,
            String logoutEndpoint
    ) {
    }

    public record SwiggyTokenPair(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            String scope
    ) {
    }
}

package com.wolfy.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.api.dto.SwiggyDtos.InitiateConnectionResponse;
import com.wolfy.backend.api.dto.SwiggyDtos.SwiggyConnectionStatusView;
import com.wolfy.backend.config.SwiggyMcpProperties;
import com.wolfy.backend.domain.SwiggyConnectionStatus;
import com.wolfy.backend.domain.SwiggyMcpAuditEvent;
import com.wolfy.backend.domain.SwiggyOAuthState;
import com.wolfy.backend.domain.SwiggyUserConnection;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.SwiggyMcpAuditEventRepository;
import com.wolfy.backend.repository.SwiggyOAuthStateRepository;
import com.wolfy.backend.repository.SwiggyUserConnectionRepository;
import com.wolfy.backend.security.TokenEncryptionService;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.swiggy.SwiggyMcpClient;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import com.wolfy.backend.swiggy.SwiggyMcpException;
import com.wolfy.backend.swiggy.SwiggyOAuthClient;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.OAuthServerMetadata;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.SwiggyTokenPair;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SwiggyConnectionService {

    private static final long OAUTH_STATE_TTL_MINUTES = 10;
    private static final long PROACTIVE_REFRESH_SECONDS = 60;

    private final SwiggyMcpProperties properties;
    private final SwiggyOAuthClient oauthClient;
    private final SwiggyMcpClient mcpClient;
    private final TokenEncryptionService encryptionService;
    private final SwiggyOAuthStateRepository stateRepository;
    private final SwiggyUserConnectionRepository connectionRepository;
    private final SwiggyMcpAuditEventRepository auditRepository;
    private final ObjectMapper objectMapper;

    public SwiggyConnectionService(
            SwiggyMcpProperties properties,
            SwiggyOAuthClient oauthClient,
            SwiggyMcpClient mcpClient,
            TokenEncryptionService encryptionService,
            SwiggyOAuthStateRepository stateRepository,
            SwiggyUserConnectionRepository connectionRepository,
            SwiggyMcpAuditEventRepository auditRepository,
            ObjectMapper objectMapper) {
        this.properties = properties;
        this.oauthClient = oauthClient;
        this.mcpClient = mcpClient;
        this.encryptionService = encryptionService;
        this.stateRepository = stateRepository;
        this.connectionRepository = connectionRepository;
        this.auditRepository = auditRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public SwiggyConnectionStatusView getConnectionStatus(WolfyPrincipal principal) {
        SwiggyUserConnection connection = connectionRepository.findByUserId(principal.userId()).orElse(null);
        return toView(connection);
    }

    @Transactional
    public InitiateConnectionResponse initiateConnection(WolfyPrincipal principal, boolean consentAccepted) {
        ensureEnabled();
        if (!consentAccepted) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CONSENT_REQUIRED",
                    "Explicit user consent is required before connecting a Swiggy account");
        }

        String clientId = resolveClientId();
        String codeVerifier = oauthClient.generateCodeVerifier();
        String codeChallenge = oauthClient.computeS256Challenge(codeVerifier);
        String stateToken = oauthClient.generateStateToken();
        Instant expiresAt = Instant.now().plus(OAUTH_STATE_TTL_MINUTES, ChronoUnit.MINUTES);

        SwiggyOAuthState oauthState = new SwiggyOAuthState();
        oauthState.setUserId(principal.userId());
        oauthState.setStateToken(stateToken);
        oauthState.setCodeVerifierEncrypted(encryptionService.encrypt(codeVerifier));
        oauthState.setClientId(clientId);
        oauthState.setRedirectUri(properties.getRedirectUri());
        oauthState.setScope(properties.getScope());
        oauthState.setExpiresAt(expiresAt);
        stateRepository.save(oauthState);

        SwiggyUserConnection connection = connectionRepository.findByUserId(principal.userId()).orElseGet(() -> {
            SwiggyUserConnection created = new SwiggyUserConnection();
            created.setUserId(principal.userId());
            return created;
        });
        connection.setConsentAcceptedAt(Instant.now());
        connection.setOauthClientId(clientId);
        if (connection.getConnectionStatus() != SwiggyConnectionStatus.CONNECTED) {
            connection.setConnectionStatus(SwiggyConnectionStatus.PENDING_AUTH);
        }
        connection.setLastErrorCode(null);
        connection.setLastErrorMessage(null);
        connectionRepository.save(connection);

        OAuthServerMetadata metadata = oauthClient.fetchAuthorizationServerMetadata();
        String authorizationUrl = oauthClient.buildAuthorizationUrl(
                metadata.authorizationEndpoint(),
                clientId,
                properties.getRedirectUri(),
                codeChallenge,
                stateToken,
                properties.getScope()
        );

        recordAudit(principal.userId(), "OAUTH_INITIATED", null, "SUCCESS", "PKCE S256 authorization flow started");
        return new InitiateConnectionResponse(authorizationUrl, stateToken, expiresAt, properties.getRedirectUri(), properties.getScope());
    }

    @Transactional(noRollbackFor = {ApiException.class, SwiggyMcpException.class})
    public SwiggyConnectionStatusView completeOAuthCallback(WolfyPrincipal principal, String code, String stateToken) {
        ensureEnabled();
        SwiggyOAuthState oauthState = stateRepository.findByStateToken(stateToken.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OAUTH_STATE",
                        "Swiggy OAuth state is invalid"));

        Instant now = Instant.now();
        if (!oauthState.getUserId().equals(principal.userId())) {
            recordAudit(principal.userId(), "OAUTH_CALLBACK", null, "FORBIDDEN", "State ownership mismatch");
            throw new ApiException(HttpStatus.FORBIDDEN, "OAUTH_STATE_MISMATCH",
                    "OAuth callback state does not belong to the signed-in Wolfy user");
        }
        if (!oauthState.isUsable(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_OAUTH_STATE",
                    "Swiggy OAuth authorization state has expired or was already used");
        }

        oauthState.setConsumedAt(now);
        stateRepository.save(oauthState);

        SwiggyUserConnection connection = connectionRepository.findByUserId(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONNECTION_NOT_FOUND",
                        "Pending Swiggy connection record was not found"));

        try {
            String codeVerifier = encryptionService.decrypt(oauthState.getCodeVerifierEncrypted());
            SwiggyTokenPair tokenPair = oauthClient.exchangeAuthorizationCode(
                    code.trim(), codeVerifier, oauthState.getClientId(), oauthState.getRedirectUri());

            List<DiscoveredMcpTool> tools = mcpClient.initializeAndListTools(tokenPair.accessToken());

            connection.setConnectionStatus(SwiggyConnectionStatus.CONNECTED);
            connection.setOauthClientId(oauthState.getClientId());
            connection.setGrantedScope(tokenPair.scope());
            connection.setAccessTokenEncrypted(encryptionService.encrypt(tokenPair.accessToken()));
            connection.setRefreshTokenEncrypted(encryptionService.encrypt(tokenPair.refreshToken()));
            connection.setAccessTokenExpiresAt(now.plusSeconds(tokenPair.expiresInSeconds()));
            connection.setConnectedAt(now);
            connection.setLastToolSyncAt(now);
            connection.setDisconnectedAt(null);
            connection.setLastErrorCode(null);
            connection.setLastErrorMessage(null);
            connection.setDiscoveredToolsJson(serializeTools(tools));
            connection = connectionRepository.save(connection);

            recordAudit(principal.userId(), "OAUTH_CONNECTED", null, "SUCCESS",
                    "Discovered " + tools.size() + " Swiggy Food MCP tools");
            return toView(connection);
        } catch (SwiggyMcpException mcpException) {
            connection.setConnectionStatus(SwiggyConnectionStatus.ERROR);
            connection.setLastErrorCode(mcpException.getErrorCode());
            connection.setLastErrorMessage(truncate(mcpException.getMessage(), 500));
            connectionRepository.save(connection);
            recordAudit(principal.userId(), "OAUTH_CALLBACK", null, "FAILED", mcpException.getErrorCode());
            throw mcpException;
        }
    }

    @Transactional(noRollbackFor = {ApiException.class, SwiggyMcpException.class})
    public SwiggyConnectionStatusView refreshConnection(WolfyPrincipal principal) {
        ensureEnabled();
        SwiggyUserConnection connection = requireConnection(principal.userId());
        String refreshedAccessToken = performTokenRefresh(connection);
        List<DiscoveredMcpTool> tools = mcpClient.initializeAndListTools(refreshedAccessToken);
        connection.setLastToolSyncAt(Instant.now());
        connection.setDiscoveredToolsJson(serializeTools(tools));
        connection = connectionRepository.save(connection);
        return toView(connection);
    }

    @Transactional
    public SwiggyConnectionStatusView disconnect(WolfyPrincipal principal) {
        SwiggyUserConnection connection = connectionRepository.findByUserId(principal.userId()).orElse(null);
        if (connection == null) {
            return toView(null);
        }

        if (connection.getAccessTokenEncrypted() != null) {
            try {
                String accessToken = encryptionService.decrypt(connection.getAccessTokenEncrypted());
                oauthClient.revokeSession(accessToken);
            } catch (Exception ignored) {
                // Always clear local tokens even if decryption/remote revoke fails
            }
        }

        connection.setConnectionStatus(SwiggyConnectionStatus.DISCONNECTED);
        connection.setAccessTokenEncrypted(null);
        connection.setRefreshTokenEncrypted(null);
        connection.setAccessTokenExpiresAt(null);
        connection.setDiscoveredToolsJson(null);
        connection.setLastErrorCode(null);
        connection.setLastErrorMessage(null);
        connection.setDisconnectedAt(Instant.now());
        connection = connectionRepository.save(connection);

        recordAudit(principal.userId(), "DISCONNECTED", null, "SUCCESS", "User disconnected Swiggy account");
        return toView(connection);
    }

    @Transactional(noRollbackFor = {ApiException.class, SwiggyMcpException.class})
    public String getValidAccessToken(UUID userId) {
        ensureEnabled();
        SwiggyUserConnection connection = requireConnection(userId);
        if (connection.getConnectionStatus() != SwiggyConnectionStatus.CONNECTED
                || connection.getAccessTokenEncrypted() == null) {
            throw new ApiException(HttpStatus.PRECONDITION_REQUIRED, "SWIGGY_NOT_CONNECTED",
                    "Connect your Swiggy account first to use Swiggy Food discovery and ordering");
        }

        Instant expiresAt = connection.getAccessTokenExpiresAt();
        if (expiresAt != null && expiresAt.isBefore(Instant.now().plusSeconds(PROACTIVE_REFRESH_SECONDS))) {
            return performTokenRefresh(connection);
        }
        return encryptionService.decrypt(connection.getAccessTokenEncrypted());
    }

    @Transactional(noRollbackFor = {ApiException.class, SwiggyMcpException.class})
    public String forceRefreshAccessToken(UUID userId) {
        ensureEnabled();
        SwiggyUserConnection connection = requireConnection(userId);
        return performTokenRefresh(connection);
    }

    public void recordToolCallAudit(UUID userId, String toolName, String outcome, String details) {
        recordAudit(userId, "MCP_TOOL_CALL", toolName, outcome, details);
    }

    private String performTokenRefresh(SwiggyUserConnection connection) {
        if (connection.getRefreshTokenEncrypted() == null) {
            markTokenExpired(connection, "SWIGGY_NO_REFRESH_TOKEN", "Swiggy session expired; please reconnect your Swiggy account");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "SWIGGY_SESSION_EXPIRED",
                    "Swiggy session expired; please reconnect your Swiggy account");
        }

        try {
            String currentRefreshToken = encryptionService.decrypt(connection.getRefreshTokenEncrypted());
            SwiggyTokenPair refreshed = oauthClient.refreshAccessToken(currentRefreshToken);
            Instant now = Instant.now();

            connection.setConnectionStatus(SwiggyConnectionStatus.CONNECTED);
            connection.setAccessTokenEncrypted(encryptionService.encrypt(refreshed.accessToken()));
            if (refreshed.refreshToken() != null && !refreshed.refreshToken().isBlank()) {
                // Per Swiggy docs: refresh token rotates on every exchange; persist latest and discard old.
                connection.setRefreshTokenEncrypted(encryptionService.encrypt(refreshed.refreshToken()));
            }
            connection.setAccessTokenExpiresAt(now.plusSeconds(refreshed.expiresInSeconds()));
            connection.setLastRefreshedAt(now);
            connection.setLastErrorCode(null);
            connection.setLastErrorMessage(null);
            connectionRepository.save(connection);

            recordAudit(connection.getUserId(), "OAUTH_TOKEN_REFRESHED", null, "SUCCESS", "Access and refresh tokens rotated");
            return refreshed.accessToken();
        } catch (SwiggyMcpException exception) {
            if (exception.getHttpStatus() == HttpStatus.UNAUTHORIZED) {
                markTokenExpired(connection, exception.getErrorCode(), exception.getMessage());
            } else {
                connection.setLastErrorCode(exception.getErrorCode());
                connection.setLastErrorMessage(truncate(exception.getMessage(), 500));
                connectionRepository.save(connection);
            }
            recordAudit(connection.getUserId(), "OAUTH_TOKEN_REFRESH", null, "FAILED", exception.getErrorCode());
            throw exception;
        }
    }

    private void markTokenExpired(SwiggyUserConnection connection, String code, String message) {
        connection.setConnectionStatus(SwiggyConnectionStatus.TOKEN_EXPIRED);
        connection.setAccessTokenEncrypted(null);
        connection.setRefreshTokenEncrypted(null);
        connection.setLastErrorCode(code);
        connection.setLastErrorMessage(truncate(message, 500));
        connectionRepository.save(connection);
    }

    private SwiggyUserConnection requireConnection(UUID userId) {
        return connectionRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.PRECONDITION_REQUIRED, "SWIGGY_NOT_CONNECTED",
                        "No Swiggy account is connected for this Wolfy account"));
    }

    private String resolveClientId() {
        if (properties.getClientId() != null && !properties.getClientId().isBlank()) {
            return properties.getClientId().trim();
        }
        return oauthClient.registerDynamicClient(properties.getRedirectUri(), "WOLFY Campus Food Platform");
    }

    private void ensureEnabled() {
        if (!properties.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SWIGGY_MCP_DISABLED",
                    "Swiggy Food MCP integration is currently disabled by server configuration");
        }
    }

    private void recordAudit(UUID userId, String eventType, String toolName, String outcome, String details) {
        SwiggyMcpAuditEvent event = new SwiggyMcpAuditEvent();
        event.setUserId(userId);
        event.setEventType(eventType);
        event.setToolName(toolName);
        event.setOutcome(outcome);
        event.setDetails(truncate(details, 500));
        auditRepository.save(event);
    }

    private SwiggyConnectionStatusView toView(SwiggyUserConnection connection) {
        boolean staticClientConfigured = properties.getClientId() != null && !properties.getClientId().isBlank();
        String mode = properties.getMode() != null && !properties.getMode().isBlank()
                ? properties.getMode().trim().toUpperCase()
                : "LIVE";
        if (connection == null) {
            return new SwiggyConnectionStatusView(
                    SwiggyConnectionStatus.DISCONNECTED,
                    properties.isEnabled(),
                    mode,
                    staticClientConfigured,
                    properties.getFoodEndpointUrl(),
                    properties.getRedirectUri(),
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    List.of()
            );
        }
        return new SwiggyConnectionStatusView(
                connection.getConnectionStatus(),
                properties.isEnabled(),
                mode,
                staticClientConfigured,
                properties.getFoodEndpointUrl(),
                properties.getRedirectUri(),
                connection.getGrantedScope(),
                connection.getAccessTokenExpiresAt(),
                connection.getConnectedAt(),
                connection.getLastRefreshedAt(),
                connection.getLastToolSyncAt(),
                connection.getDisconnectedAt(),
                connection.getLastErrorCode(),
                connection.getLastErrorMessage(),
                deserializeTools(connection.getDiscoveredToolsJson())
        );
    }

    private String serializeTools(List<DiscoveredMcpTool> tools) {
        try {
            return objectMapper.writeValueAsString(tools);
        } catch (Exception ignored) {
            return "[]";
        }
    }

    private List<DiscoveredMcpTool> deserializeTools(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private String truncate(String value, int maxLen) {
        if (value == null) return null;
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}

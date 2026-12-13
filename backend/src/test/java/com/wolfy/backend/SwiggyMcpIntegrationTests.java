package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.SwiggyConnectionStatus;
import com.wolfy.backend.domain.SwiggyUserConnection;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.SwiggyUserConnectionRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.swiggy.SwiggyMcpClient;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import com.wolfy.backend.swiggy.SwiggyMcpException;
import com.wolfy.backend.swiggy.SwiggyOAuthClient;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.OAuthServerMetadata;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.SwiggyTokenPair;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Integration tests for Wolfy's Swiggy MCP OAuth flow, token encryption, refresh rotation,
 * disconnect, authorization boundaries, and error handling using mocked Swiggy upstream clients.
 */
@SpringBootTest
@AutoConfigureMockMvc
class SwiggyMcpIntegrationTests {

    private static final UUID IIIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111101");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private SwiggyUserConnectionRepository connectionRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoBean
    private SwiggyOAuthClient oauthClient;

    @MockitoBean
    private SwiggyMcpClient mcpClient;

    @BeforeEach
    void setUpDefaults() {
        when(oauthClient.generateCodeVerifier()).thenReturn("pkce-verifier-secret-value");
        when(oauthClient.computeS256Challenge(anyString())).thenReturn("pkce-challenge-s256");
        when(oauthClient.generateStateToken()).thenAnswer(inv -> "state-" + UUID.randomUUID());
        when(oauthClient.fetchAuthorizationServerMetadata()).thenReturn(new OAuthServerMetadata(
                "https://mcp-test.swiggy.local/auth/authorize",
                "https://mcp-test.swiggy.local/auth/token",
                "https://mcp-test.swiggy.local/auth/register",
                "https://mcp-test.swiggy.local/auth/logout"
        ));
        when(oauthClient.buildAuthorizationUrl(anyString(), anyString(), anyString(), anyString(), anyString(), anyString()))
                .thenAnswer(inv -> inv.getArgument(0) + "?state=" + inv.getArgument(4));
    }

    @Test
    void oauthPkceFlowTokenEncryptionAutoRefreshAndDisconnectWorkSafely() throws Exception {
        User studentA = createActiveUser("swiggy.a." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT);
        User studentB = createActiveUser("swiggy.b." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT);
        User collegeAdmin = createActiveUser("swiggy.admin." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.COLLEGE_ADMIN);

        String tokenA = login(studentA.getEmail());
        String tokenB = login(studentB.getEmail());
        String adminToken = login(collegeAdmin.getEmail());

        // 1. Unauthorized role / unauthenticated access blocked
        mockMvc.perform(get("/api/v1/swiggy/connection")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/swiggy/connection").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // 2. Consent required before initiating OAuth
        mockMvc.perform(post("/api/v1/swiggy/connect/initiate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("consentAccepted", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("CONSENT_REQUIRED"));

        // 3. Initiate OAuth PKCE flow -> status stays PENDING_AUTH, never CONNECTED
        MvcResult initRes = mockMvc.perform(post("/api/v1/swiggy/connect/initiate")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("consentAccepted", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authorizationUrl").isNotEmpty())
                .andExpect(jsonPath("$.state").isNotEmpty())
                .andReturn();

        String state = objectMapper.readTree(initRes.getResponse().getContentAsString()).get("state").asText();

        mockMvc.perform(get("/api/v1/swiggy/connection").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_AUTH"));

        // 4. Student B cannot hijack Student A's OAuth state
        mockMvc.perform(post("/api/v1/swiggy/connect/callback")
                        .header("Authorization", "Bearer " + tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "auth-code-1", "state", state))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("OAUTH_STATE_MISMATCH"));

        // 5. Complete OAuth callback for Student A
        when(oauthClient.exchangeAuthorizationCode(eq("auth-code-1"), eq("pkce-verifier-secret-value"), anyString(), anyString()))
                .thenReturn(new SwiggyTokenPair("raw-swiggy-access-1", "raw-swiggy-refresh-1", 432000L, "mcp:tools"));
        when(mcpClient.initializeAndListTools("raw-swiggy-access-1"))
                .thenReturn(List.of(
                        new DiscoveredMcpTool("get_addresses", "Get saved addresses"),
                        new DiscoveredMcpTool("search_restaurants", "Search restaurants")
                ));

        mockMvc.perform(post("/api/v1/swiggy/connect/callback")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "auth-code-1", "state", state))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONNECTED"))
                .andExpect(jsonPath("$.discoveredTools.length()").value(2))
                .andExpect(content().string(not(containsString("raw-swiggy-access-1"))))
                .andExpect(content().string(not(containsString("raw-swiggy-refresh-1"))));

        // Reusing same state fails
        mockMvc.perform(post("/api/v1/swiggy/connect/callback")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "auth-code-1", "state", state))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("EXPIRED_OAUTH_STATE"));

        // Verify stored tokens are encrypted in DB (never plaintext)
        SwiggyUserConnection stored = connectionRepository.findByUserId(studentA.getId()).orElseThrow();
        assertThat(stored.getAccessTokenEncrypted()).isNotBlank().doesNotContain("raw-swiggy-access-1");
        assertThat(stored.getRefreshTokenEncrypted()).isNotBlank().doesNotContain("raw-swiggy-refresh-1");

        // 6. Expired access token triggers automatic refresh + retry for read tool
        when(mcpClient.callTool(eq("raw-swiggy-access-1"), eq("get_addresses"), anyMap(), eq(false)))
                .thenThrow(SwiggyMcpException.authExpired("Token expired"));
        when(oauthClient.refreshAccessToken("raw-swiggy-refresh-1"))
                .thenReturn(new SwiggyTokenPair("raw-swiggy-access-2", "raw-swiggy-refresh-2", 2592000L, "mcp:tools"));
        JsonNode addrJson = objectMapper.readTree("{\"addresses\":[{\"id\":\"addr_42\",\"addressLine\":\"IIIT Gate\"}]}");
        when(mcpClient.callTool(eq("raw-swiggy-access-2"), eq("get_addresses"), anyMap(), eq(false)))
                .thenReturn(addrJson);

        mockMvc.perform(get("/api/v1/swiggy/food/addresses").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.addresses[0].id").value("addr_42"));

        // 7. Order placement requires explicit userConfirmed=true and forwards live result
        mockMvc.perform(post("/api/v1/swiggy/food/orders")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("addressId", "addr_42", "userConfirmed", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("ORDER_CONFIRMATION_REQUIRED"));

        when(mcpClient.callTool(eq("raw-swiggy-access-2"), eq("place_food_order"), anyMap(), eq(true)))
                .thenReturn(objectMapper.readTree("{\"orderId\":\"ord_101\",\"status\":\"PENDING_PAYMENT\"}"));

        mockMvc.perform(post("/api/v1/swiggy/food/orders")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "addressId", "addr_42",
                                "paymentMethod", "UPI",
                                "userConfirmed", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderId").value("ord_101"));

        // 8. MCP tool error surfaced cleanly without fabricating fallback data
        when(mcpClient.callTool(eq("raw-swiggy-access-2"), eq("search_restaurants"), anyMap(), eq(false)))
                .thenThrow(new SwiggyMcpException(HttpStatus.TOO_MANY_REQUESTS, "SWIGGY_RATE_LIMITED",
                        "Gateway rate limit", -32000, 15L, null));

        mockMvc.perform(post("/api/v1/swiggy/food/restaurants/search")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("query", "biryani", "addressId", "addr_42"))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error").value("SWIGGY_RATE_LIMITED"))
                .andExpect(jsonPath("$.retryAfterSeconds").value(15));

        // 9. Disconnect revokes Swiggy session, clears tokens, and blocks subsequent calls
        mockMvc.perform(post("/api/v1/swiggy/disconnect").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISCONNECTED"));

        verify(oauthClient).revokeSession("raw-swiggy-access-2");

        SwiggyUserConnection disconnected = connectionRepository.findByUserId(studentA.getId()).orElseThrow();
        assertThat(disconnected.getConnectionStatus()).isEqualTo(SwiggyConnectionStatus.DISCONNECTED);
        assertThat(disconnected.getAccessTokenEncrypted()).isNull();
        assertThat(disconnected.getRefreshTokenEncrypted()).isNull();

        mockMvc.perform(get("/api/v1/swiggy/food/addresses").header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isPreconditionRequired())
                .andExpect(jsonPath("$.error").value("SWIGGY_NOT_CONNECTED"));
    }

    @Test
    void failedRefreshMarksSessionTokenExpiredAndWipesInvalidTokens() throws Exception {
        User student = createActiveUser("swiggy.exp." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT);
        String jwt = login(student.getEmail());

        MvcResult initRes = mockMvc.perform(post("/api/v1/swiggy/connect/initiate")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("consentAccepted", true))))
                .andExpect(status().isOk())
                .andReturn();
        String state = objectMapper.readTree(initRes.getResponse().getContentAsString()).get("state").asText();

        when(oauthClient.exchangeAuthorizationCode(anyString(), anyString(), anyString(), anyString()))
                .thenReturn(new SwiggyTokenPair("access-exp", "refresh-revoked", 10L, "mcp:tools"));
        when(mcpClient.initializeAndListTools("access-exp"))
                .thenReturn(List.of(new DiscoveredMcpTool("get_addresses", "Addresses")));

        mockMvc.perform(post("/api/v1/swiggy/connect/callback")
                        .header("Authorization", "Bearer " + jwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", "code-exp", "state", state))))
                .andExpect(status().isOk());

        // Because expires_in was 10s (<= 60s proactive threshold), calling a tool triggers refresh
        when(oauthClient.refreshAccessToken("refresh-revoked"))
                .thenThrow(new SwiggyMcpException(HttpStatus.UNAUTHORIZED, "SWIGGY_OAUTH_INVALID_GRANT",
                        "Refresh token revoked", null, null, null));

        mockMvc.perform(get("/api/v1/swiggy/food/addresses").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("SWIGGY_OAUTH_INVALID_GRANT"));

        mockMvc.perform(get("/api/v1/swiggy/connection").header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TOKEN_EXPIRED"));

        SwiggyUserConnection conn = connectionRepository.findByUserId(student.getId()).orElseThrow();
        assertThat(conn.getAccessTokenEncrypted()).isNull();
        assertThat(conn.getRefreshTokenEncrypted()).isNull();
    }

    private User createActiveUser(String email, UserRole role) {
        College college = collegeRepository.findById(IIIT_TRICHY_ID).orElseThrow();
        User user = new User();
        user.setEmail(email);
        user.setDisplayName("Wolfy Test User");
        user.setRole(role);
        user.setCollege(college);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        if (role == UserRole.STUDENT) {
            user.setStudentIdCode("STU-" + UUID.randomUUID().toString().substring(0, 6));
        }
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfySecure123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
}

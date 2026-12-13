package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.wolfy.backend.config.SwiggyMcpProperties;
import com.wolfy.backend.swiggy.SwiggyMcpClient;
import com.wolfy.backend.swiggy.SwiggyMcpClient.DiscoveredMcpTool;
import com.wolfy.backend.swiggy.SwiggyMcpException;
import com.wolfy.backend.swiggy.SwiggyOAuthClient;
import com.wolfy.backend.swiggy.SwiggyOAuthClient.SwiggyTokenPair;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class SwiggyMcpWireTransportTests {

    private HttpServer server;
    private SwiggyOAuthClient oauthClient;
    private SwiggyMcpClient mcpClient;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final AtomicInteger searchAttempts = new AtomicInteger(0);
    private final AtomicInteger orderAttempts = new AtomicInteger(0);

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        int port = server.getAddress().getPort();
        String baseUrl = "http://127.0.0.1:" + port;

        server.createContext("/.well-known/oauth-authorization-server", exchange -> writeJson(exchange, 200,
                Map.of(
                        "authorization_endpoint", baseUrl + "/auth/authorize",
                        "token_endpoint", baseUrl + "/auth/token",
                        "registration_endpoint", baseUrl + "/auth/register"
                )));

        server.createContext("/auth/register", exchange -> writeJson(exchange, 201,
                Map.of("client_id", "dcr-wolfy-client-123")));

        server.createContext("/auth/token", exchange -> {
            String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            JsonNode req = objectMapper.readTree(body);
            String grantType = req.path("grant_type").asText();
            if ("authorization_code".equals(grantType) && "valid-code".equals(req.path("code").asText())) {
                writeJson(exchange, 200, Map.of(
                        "access_token", "swiggy-access-1",
                        "refresh_token", "swiggy-refresh-1",
                        "expires_in", 432000,
                        "scope", "mcp:tools mcp:resources"
                ));
            } else if ("refresh_token".equals(grantType) && "swiggy-refresh-1".equals(req.path("refresh_token").asText())) {
                writeJson(exchange, 200, Map.of(
                        "access_token", "swiggy-access-2",
                        "refresh_token", "swiggy-refresh-2",
                        "expires_in", 2592000
                ));
            } else {
                writeJson(exchange, 400, Map.of(
                        "error", "invalid_grant",
                        "error_description", "Token expired or invalid"
                ));
            }
        });

        server.createContext("/auth/logout", exchange -> {
            exchange.sendResponseHeaders(204, -1);
            exchange.close();
        });

        server.createContext("/food", exchange -> {
            String auth = exchange.getRequestHeaders().getFirst("Authorization");
            if (!"Bearer swiggy-access-1".equals(auth) && !"Bearer swiggy-access-2".equals(auth)) {
                writeJson(exchange, 401, Map.of("error", Map.of("code", -32001, "message", "Invalid bearer token")));
                return;
            }
            JsonNode rpc = objectMapper.readTree(exchange.getRequestBody().readAllBytes());
            String method = rpc.path("method").asText();
            long id = rpc.path("id").asLong(1);

            if ("initialize".equals(method)) {
                writeJson(exchange, 200, Map.of(
                        "jsonrpc", "2.0",
                        "id", id,
                        "result", Map.of("protocolVersion", "2025-03-26", "serverInfo", Map.of("name", "swiggy-food-stub"))
                ));
                return;
            }
            if ("notifications/initialized".equals(method)) {
                exchange.sendResponseHeaders(202, -1);
                exchange.close();
                return;
            }
            if ("tools/list".equals(method)) {
                writeJson(exchange, 200, Map.of(
                        "jsonrpc", "2.0",
                        "id", id,
                        "result", Map.of("tools", List.of(
                                Map.of("name", "get_addresses", "description", "Get saved addresses"),
                                Map.of("name", "search_restaurants", "description", "Search delivery restaurants")
                        ))
                ));
                return;
            }
            if ("tools/call".equals(method)) {
                String toolName = rpc.path("params").path("name").asText();
                if ("search_restaurants".equals(toolName)) {
                    int attempt = searchAttempts.incrementAndGet();
                    if (attempt == 1) {
                        writeJson(exchange, 503, Map.of("error", Map.of("message", "Upstream busy")));
                        return;
                    }
                    writeJson(exchange, 200, Map.of(
                            "jsonrpc", "2.0",
                            "id", id,
                            "result", Map.of(
                                    "structuredContent", Map.of("restaurants", List.of(Map.of("id", "rest_1", "name", "Spice Route"))),
                                    "content", List.of(Map.of("type", "text", "text", "Found 1 restaurant"))
                            )
                    ));
                    return;
                }
                if ("get_addresses".equals(toolName)) {
                    // Fallback JSON envelope inside content text when structuredContent is absent
                    writeJson(exchange, 200, Map.of(
                            "jsonrpc", "2.0",
                            "id", id,
                            "result", Map.of(
                                    "content", List.of(Map.of("type", "text", "text",
                                            "{\"success\":true,\"data\":{\"addresses\":[{\"id\":\"addr_1\",\"addressLine\":\"Campus Gate\"}]}}"))
                            )
                    ));
                    return;
                }
                if ("fetch_food_coupons".equals(toolName)) {
                    exchange.getResponseHeaders().add("Retry-After", "12");
                    writeJson(exchange, 429, Map.of("error", Map.of("code", -32000, "message", "Rate limit exceeded")));
                    return;
                }
                if ("get_restaurant_menu".equals(toolName)) {
                    writeJson(exchange, 200, Map.of(
                            "jsonrpc", "2.0",
                            "id", id,
                            "result", Map.of(
                                    "isError", true,
                                    "structuredContent", Map.of(
                                            "success", false,
                                            "error", Map.of("message", "Restaurant closed", "reportId", "ERR-999")
                                    )
                            )
                    ));
                    return;
                }
                if ("place_food_order".equals(toolName)) {
                    orderAttempts.incrementAndGet();
                    writeJson(exchange, 503, Map.of("error", Map.of("message", "Order gateway timeout")));
                    return;
                }
            }
            writeJson(exchange, 400, Map.of("error", Map.of("message", "Unknown method")));
        });

        server.start();

        SwiggyMcpProperties props = new SwiggyMcpProperties();
        props.setAuthBaseUrl(baseUrl);
        props.setFoodEndpointUrl(baseUrl + "/food");
        props.setRedirectUri("http://localhost:5173/?swiggy_callback=1");
        props.setConnectTimeoutMs(2000);
        props.setReadTimeoutMs(2000);
        props.setMaxReadRetries(2);

        oauthClient = new SwiggyOAuthClient(props, objectMapper);
        mcpClient = new SwiggyMcpClient(props, objectMapper);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void oauthPkceDcrExchangeRefreshAndLogoutWorkOverHttp() {
        String verifier = oauthClient.generateCodeVerifier();
        String challenge = oauthClient.computeS256Challenge(verifier);
        assertThat(challenge).isNotBlank().isNotEqualTo(verifier);

        String clientId = oauthClient.registerDynamicClient("http://localhost:5173/?swiggy_callback=1", "Wolfy Test");
        assertThat(clientId).isEqualTo("dcr-wolfy-client-123");

        SwiggyTokenPair pair = oauthClient.exchangeAuthorizationCode(
                "valid-code", verifier, clientId, "http://localhost:5173/?swiggy_callback=1");
        assertThat(pair.accessToken()).isEqualTo("swiggy-access-1");
        assertThat(pair.refreshToken()).isEqualTo("swiggy-refresh-1");

        SwiggyTokenPair rotated = oauthClient.refreshAccessToken(pair.refreshToken());
        assertThat(rotated.accessToken()).isEqualTo("swiggy-access-2");
        assertThat(rotated.refreshToken()).isEqualTo("swiggy-refresh-2");

        assertThatThrownBy(() -> oauthClient.refreshAccessToken("bad-refresh"))
                .isInstanceOf(SwiggyMcpException.class)
                .satisfies(ex -> assertThat(((SwiggyMcpException) ex).getHttpStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        oauthClient.revokeSession(rotated.accessToken());
    }

    @Test
    void mcpStreamableHttpHandlesHandshakeStructuredResultsRetries429AndErrors() {
        List<DiscoveredMcpTool> tools = mcpClient.initializeAndListTools("swiggy-access-1");
        assertThat(tools).extracting(DiscoveredMcpTool::name).containsExactly("get_addresses", "search_restaurants");

        // Read-only tool retries on transient 503 and reads structuredContent
        JsonNode restaurants = mcpClient.callTool("swiggy-access-1", "search_restaurants", Map.of("query", "biryani"), false);
        assertThat(restaurants.path("restaurants").get(0).path("name").asText()).isEqualTo("Spice Route");
        assertThat(searchAttempts.get()).isEqualTo(2);

        // Falls back cleanly to content JSON envelope when structuredContent is absent
        JsonNode addresses = mcpClient.callTool("swiggy-access-1", "get_addresses", Map.of(), false);
        assertThat(addresses.path("addresses").get(0).path("id").asText()).isEqualTo("addr_1");

        // 429 preserves Retry-After
        assertThatThrownBy(() -> mcpClient.callTool("swiggy-access-1", "fetch_food_coupons", Map.of(), false))
                .isInstanceOf(SwiggyMcpException.class)
                .satisfies(ex -> {
                    SwiggyMcpException mcpEx = (SwiggyMcpException) ex;
                    assertThat(mcpEx.getHttpStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
                    assertThat(mcpEx.getRetryAfterSeconds()).isEqualTo(12L);
                });

        // Tool-level error envelope extracts message & reportId
        assertThatThrownBy(() -> mcpClient.callTool("swiggy-access-1", "get_restaurant_menu", Map.of(), false))
                .isInstanceOf(SwiggyMcpException.class)
                .satisfies(ex -> {
                    SwiggyMcpException mcpEx = (SwiggyMcpException) ex;
                    assertThat(mcpEx.getErrorCode()).isEqualTo("SWIGGY_TOOL_ERROR");
                    assertThat(mcpEx.getReportId()).isEqualTo("ERR-999");
                });

        // Mutating order call NEVER retries automatically on 503
        assertThatThrownBy(() -> mcpClient.callTool("swiggy-access-1", "place_food_order", Map.of("addressId", "addr_1"), true))
                .isInstanceOf(SwiggyMcpException.class);
        assertThat(orderAttempts.get()).isEqualTo(1);

        // Invalid token maps to SWIGGY_AUTH_EXPIRED
        assertThatThrownBy(() -> mcpClient.callTool("expired-token", "get_addresses", Map.of(), false))
                .isInstanceOf(SwiggyMcpException.class)
                .satisfies(ex -> assertThat(((SwiggyMcpException) ex).getErrorCode()).isEqualTo("SWIGGY_AUTH_EXPIRED"));
    }

    private void writeJson(com.sun.net.httpserver.HttpExchange exchange, int status, Object payload) throws IOException {
        byte[] bytes = objectMapper.writeValueAsBytes(payload);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}

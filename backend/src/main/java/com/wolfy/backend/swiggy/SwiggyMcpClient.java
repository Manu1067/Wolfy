package com.wolfy.backend.swiggy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.config.SwiggyMcpProperties;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;

/**
 * Streamable HTTP (stateless JSON mode, JSON-RPC 2.0) client for Swiggy Food MCP.
 * Follows https://mcp.swiggy.com/builders/docs/reference/protocol.md and read-tool-results.md.
 */
@Service
public class SwiggyMcpClient {

    private static final String PROTOCOL_VERSION = "2025-03-26";
    private static final String ACCEPT_HEADER = "application/json, text/event-stream";

    private final SwiggyMcpProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final AtomicLong requestIdSeq = new AtomicLong(1);

    public SwiggyMcpClient(SwiggyMcpProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(properties.getConnectTimeoutMs()))
                .build();
    }

    public List<DiscoveredMcpTool> initializeAndListTools(String accessToken) {
        Map<String, Object> initParams = new LinkedHashMap<>();
        initParams.put("protocolVersion", PROTOCOL_VERSION);
        initParams.put("capabilities", Map.of());
        initParams.put("clientInfo", Map.of("name", "wolfy-backend", "version", "1.0.0"));

        sendJsonRpc(accessToken, "initialize", initParams, true);
        sendNotification(accessToken, "notifications/initialized");

        JsonNode listResult = sendJsonRpc(accessToken, "tools/list", Map.of(), true);
        JsonNode toolsNode = listResult.path("tools");
        List<DiscoveredMcpTool> tools = new ArrayList<>();
        if (toolsNode.isArray()) {
            for (JsonNode tool : toolsNode) {
                String name = tool.path("name").asText("");
                if (!name.isBlank()) {
                    tools.add(new DiscoveredMcpTool(name, tool.path("description").asText("")));
                }
            }
        }
        return tools;
    }

    public JsonNode callTool(String accessToken, String toolName, Map<String, Object> arguments, boolean mutating) {
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("name", toolName);
        params.put("arguments", arguments != null ? arguments : Map.of());

        // Per Swiggy Error & Retry docs: never automatically retry mutating/order-placement calls.
        boolean allowRetry = !mutating;
        JsonNode resultNode = sendJsonRpc(accessToken, "tools/call", params, allowRetry);
        return extractToolPayload(resultNode);
    }

    public JsonNode extractToolPayload(JsonNode callToolResult) {
        boolean isError = callToolResult.path("isError").asBoolean(false);
        JsonNode structured = callToolResult.path("structuredContent");

        JsonNode envelope = null;
        String textSummary = null;
        JsonNode content = callToolResult.path("content");
        if (content.isArray()) {
            for (JsonNode block : content) {
                if ("text".equals(block.path("type").asText())) {
                    textSummary = block.path("text").asText(null);
                    if (textSummary != null && !textSummary.isBlank()) {
                        try {
                            envelope = objectMapper.readTree(textSummary);
                        } catch (IOException ignored) {
                            // Human-readable prose summary rather than JSON envelope
                        }
                    }
                    break;
                }
            }
        }

        boolean structuredFailed = !structured.isMissingNode()
                && structured.isObject()
                && structured.has("success")
                && !structured.path("success").asBoolean(true)
                && !structured.path("error").isMissingNode();

        boolean envelopeFailed = envelope != null
                && envelope.isObject()
                && envelope.has("success")
                && !envelope.path("success").asBoolean(true)
                && !envelope.path("error").isMissingNode();

        if (isError || structuredFailed || envelopeFailed) {
            JsonNode errNode = structuredFailed ? structured.path("error")
                    : (envelopeFailed ? envelope.path("error") : objectMapper.createObjectNode());
            String message = errNode.path("message").asText("");
            if (message.isBlank()) {
                message = textSummary != null && !textSummary.isBlank() ? textSummary : "Swiggy MCP tool call failed";
            }
            String reportId = errNode.path("reportId").asText(null);
            throw new SwiggyMcpException(HttpStatus.BAD_GATEWAY, "SWIGGY_TOOL_ERROR", message, null, null, reportId);
        }

        if (!structured.isMissingNode() && structured.isObject() && structured.size() > 0) {
            return structured;
        }
        if (envelope != null && envelope.isObject()) {
            if (envelope.has("data")) {
                return envelope.get("data");
            }
            return envelope;
        }
        throw SwiggyMcpException.upstream(
                HttpStatus.BAD_GATEWAY,
                "SWIGGY_EMPTY_TOOL_RESULT",
                "Swiggy MCP returned no structured data");
    }

    private void sendNotification(String accessToken, String method) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("jsonrpc", "2.0");
        body.put("method", method);
        try {
            String json = objectMapper.writeValueAsString(body);
            HttpRequest request = HttpRequest.newBuilder(URI.create(properties.getFoodEndpointUrl().trim()))
                    .timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                    .header(HttpHeaders.ACCEPT, ACCEPT_HEADER)
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            httpClient.send(request, HttpResponse.BodyHandlers.discarding());
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } catch (Exception ignored) {
            // Stateless JSON mode servers may return 202/204 or ignore notifications cleanly
        }
    }

    private JsonNode sendJsonRpc(String accessToken, String method, Map<String, Object> params, boolean allowRetry) {
        int maxAttempts = allowRetry ? Math.max(1, properties.getMaxReadRetries() + 1) : 1;
        SwiggyMcpException lastRetryable = null;

        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                Map<String, Object> rpc = new LinkedHashMap<>();
                rpc.put("jsonrpc", "2.0");
                rpc.put("id", requestIdSeq.getAndIncrement());
                rpc.put("method", method);
                rpc.put("params", params);

                String json = objectMapper.writeValueAsString(rpc);
                HttpRequest request = HttpRequest.newBuilder(URI.create(properties.getFoodEndpointUrl().trim()))
                        .timeout(Duration.ofMillis(properties.getReadTimeoutMs()))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                        .header(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                        .header(HttpHeaders.ACCEPT, ACCEPT_HEADER)
                        .POST(HttpRequest.BodyPublishers.ofString(json))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();
                JsonNode root = response.body() != null && !response.body().isBlank()
                        ? safeReadTree(response.body())
                        : objectMapper.createObjectNode();

                if (status == 401 || status == 419) {
                    throw SwiggyMcpException.authExpired("Swiggy session expired or unauthenticated (HTTP " + status + ")");
                }
                if (status == 403) {
                    throw new SwiggyMcpException(HttpStatus.FORBIDDEN, "SWIGGY_FORBIDDEN",
                            "Swiggy rejected access or scope for this request", -32003, null, null);
                }
                if (status == 429) {
                    throw SwiggyMcpException.rateLimited("Swiggy MCP rate limit reached", parseRetryAfter(response));
                }
                if (status == 502 || status == 503 || status == 504) {
                    throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_UPSTREAM_UNAVAILABLE",
                            "Swiggy MCP upstream unavailable (HTTP " + status + ")");
                }
                if (status >= 400) {
                    String errMsg = root.path("error").path("message").asText("Swiggy MCP HTTP error " + status);
                    throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_HTTP_ERROR", errMsg);
                }

                if (root.has("error") && !root.get("error").isNull()) {
                    JsonNode rpcError = root.get("error");
                    int rpcCode = rpcError.path("code").asInt(-32603);
                    String rpcMsg = rpcError.path("message").asText("Swiggy MCP JSON-RPC error");
                    if (rpcCode == -32001) {
                        throw SwiggyMcpException.authExpired(rpcMsg);
                    }
                    if (rpcCode == -32003) {
                        throw new SwiggyMcpException(HttpStatus.FORBIDDEN, "SWIGGY_FORBIDDEN", rpcMsg, rpcCode, null, null);
                    }
                    if (rpcCode == -32000) {
                        throw SwiggyMcpException.rateLimited(rpcMsg, parseRetryAfter(response));
                    }
                    throw new SwiggyMcpException(HttpStatus.BAD_GATEWAY, "SWIGGY_RPC_ERROR", rpcMsg, rpcCode, null, null);
                }

                return root.path("result");
            } catch (SwiggyMcpException mcpEx) {
                boolean retryable = allowRetry && attempt < maxAttempts
                        && ("SWIGGY_UPSTREAM_UNAVAILABLE".equals(mcpEx.getErrorCode())
                                || "SWIGGY_TIMEOUT".equals(mcpEx.getErrorCode()));
                if (!retryable) {
                    throw mcpEx;
                }
                lastRetryable = mcpEx;
                sleepQuietly(250L * attempt);
            } catch (HttpTimeoutException timeout) {
                SwiggyMcpException ex = SwiggyMcpException.upstream(HttpStatus.GATEWAY_TIMEOUT, "SWIGGY_TIMEOUT",
                        "Timed out calling Swiggy Food MCP endpoint");
                if (!allowRetry || attempt >= maxAttempts) {
                    throw ex;
                }
                lastRetryable = ex;
                sleepQuietly(250L * attempt);
            } catch (IOException ioEx) {
                SwiggyMcpException ex = SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_UNREACHABLE",
                        "Unable to reach Swiggy Food MCP endpoint");
                if (!allowRetry || attempt >= maxAttempts) {
                    throw ex;
                }
                lastRetryable = ex;
                sleepQuietly(250L * attempt);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_INTERRUPTED",
                        "Swiggy Food MCP call interrupted");
            }
        }
        throw lastRetryable != null ? lastRetryable
                : SwiggyMcpException.upstream(HttpStatus.BAD_GATEWAY, "SWIGGY_UNKNOWN_ERROR", "Swiggy Food MCP call failed");
    }

    private void sleepQuietly(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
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

    public record DiscoveredMcpTool(String name, String description) {
    }
}

package com.wolfy.backend.foxy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyActionType;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyConversationTurn;
import com.wolfy.backend.config.GeminiProperties;
import com.wolfy.backend.exception.ApiException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Official Google Gemini REST client calling POST /v1beta/models/{model}:generateContent
 * with strict timeouts, backend-only x-goog-api-key auth, and structured JSON output schema.
 */
@Component
public class HttpGeminiClient implements GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(HttpGeminiClient.class);

    private final GeminiProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public HttpGeminiClient(GeminiProperties properties, ObjectMapper objectMapper, RestClient.Builder builder) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        HttpClient jdkClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(Math.max(1000, properties.getConnectTimeoutMs())))
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(jdkClient);
        requestFactory.setReadTimeout(Duration.ofMillis(Math.max(2000, properties.getReadTimeoutMs())));
        String baseUrl = properties.getApiBaseUrl() != null
                ? properties.getApiBaseUrl().replaceAll("/+$", "")
                : "https://generativelanguage.googleapis.com";
        this.restClient = builder
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public GeminiStructuredReply generateCampusReply(
            String systemInstruction,
            String campusContextJson,
            List<FoxyConversationTurn> sanitizedHistory,
            String sanitizedStudentMessage) {
        if (!properties.isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_NOT_CONFIGURED",
                    "Foxy AI is currently offline because the backend Gemini API key is not configured. Your live Wolfy campus schedules, catalog, benefits, and orders remain available in the dashboard.");
        }

        Map<String, Object> body = buildRequestBody(
                systemInstruction, campusContextJson, sanitizedHistory, sanitizedStudentMessage);

        String path = "/v1beta/models/" + properties.getModel() + ":generateContent";
        String rawResponse;
        try {
            rawResponse = restClient.post()
                    .uri(path)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", properties.getApiKey())
                    .body(body)
                    .retrieve()
                    .body(String.class);
        } catch (ResourceAccessException timeoutOrNet) {
            log.warn("Gemini API timeout or connectivity error for model {}", properties.getModel());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_UNAVAILABLE",
                    "Foxy's AI assistant timed out connecting to Gemini. Please retry shortly or use the Wolfy campus tabs directly.");
        } catch (RestClientResponseException httpErr) {
            log.warn("Gemini API returned HTTP status {} for model {}",
                    httpErr.getStatusCode().value(), properties.getModel());
            if (httpErr.getStatusCode().value() == 429) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "GEMINI_RATE_LIMITED",
                        "Foxy's Gemini quota limit was reached temporarily. Please wait a moment and try again.");
            }
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_UNAVAILABLE",
                    "Foxy's Gemini AI service is temporarily unavailable (upstream status "
                            + httpErr.getStatusCode().value() + ").");
        }

        return parseGeminiEnvelope(rawResponse);
    }

    private Map<String, Object> buildRequestBody(
            String systemInstruction,
            String campusContextJson,
            List<FoxyConversationTurn> history,
            String studentMessage) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));

        List<Map<String, Object>> contents = new ArrayList<>();
        // Inject authorized, delimited campus data as the initial grounding context turn
        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text",
                        "<wolfy_authorized_campus_context>\n" + campusContextJson + "\n</wolfy_authorized_campus_context>"))
        ));
        contents.add(Map.of(
                "role", "model",
                "parts", List.of(Map.of("text",
                        "Understood. I will answer strictly from this verified Wolfy campus context without fabricating data or executing unconfirmed writes."))
        ));

        if (history != null) {
            for (FoxyConversationTurn turn : history) {
                String mappedRole = "model".equalsIgnoreCase(turn.role()) ? "model" : "user";
                contents.add(Map.of(
                        "role", mappedRole,
                        "parts", List.of(Map.of("text", turn.text()))
                ));
            }
        }

        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", "<student_question>\n" + studentMessage + "\n</student_question>"))
        ));
        body.put("contents", contents);

        Map<String, Object> genConfig = new LinkedHashMap<>();
        genConfig.put("temperature", 0.2);
        genConfig.put("maxOutputTokens", 700);
        genConfig.put("responseMimeType", "application/json");
        body.put("generationConfig", genConfig);
        return body;
    }

    private GeminiStructuredReply parseGeminiEnvelope(String rawResponse) {
        if (rawResponse == null || rawResponse.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_EMPTY_RESPONSE",
                    "Gemini returned an empty response. Please try asking Foxy again.");
        }
        try {
            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode textNode = root.path("candidates").path(0).path("content").path("parts").path(0).path("text");
            if (textNode.isMissingNode() || textNode.asText().isBlank()) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_INVALID_RESPONSE",
                        "Foxy received an incomplete AI response. Please retry.");
            }
            String payloadText = stripMarkdownFence(textNode.asText().trim());
            JsonNode structured = objectMapper.readTree(payloadText);

            String answer = structured.path("answer").asText("").trim();
            if (answer.isBlank()) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_INVALID_RESPONSE",
                        "Foxy could not form a grounded answer. Please retry.");
            }
            String intent = structured.path("intent").asText("CAMPUS_QA").trim();

            List<String> followUps = new ArrayList<>();
            JsonNode arr = structured.path("suggestedFollowUps");
            if (arr.isArray()) {
                for (JsonNode n : arr) {
                    String s = n.asText("").trim();
                    if (!s.isBlank() && followUps.size() < 4) {
                        followUps.add(s);
                    }
                }
            }

            GeminiProposedActionDraft actionDraft = parseActionDraft(structured.path("proposedAction"));
            return new GeminiStructuredReply(answer, intent, followUps, actionDraft, properties.getModel());
        } catch (ApiException e) {
            throw e;
        } catch (Exception ex) {
            log.warn("Failed to parse Gemini JSON output: {}", ex.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_PARSE_ERROR",
                    "Foxy received an unexpected response format from Gemini. Please try rephrasing your question.");
        }
    }

    private GeminiProposedActionDraft parseActionDraft(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        String rawType = node.path("actionType").asText("NONE").trim().toUpperCase();
        FoxyActionType actionType;
        try {
            actionType = FoxyActionType.valueOf(rawType);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
        if (actionType == FoxyActionType.NONE) {
            return null;
        }

        List<QuoteLineItemRequest> items = new ArrayList<>();
        JsonNode itemArr = node.path("items");
        if (itemArr.isArray()) {
            for (JsonNode it : itemArr) {
                String id = it.path("itemId").asText("").trim();
                int qty = it.path("quantity").asInt(1);
                if (!id.isBlank() && qty >= 1 && qty <= 25) {
                    items.add(new QuoteLineItemRequest(id, qty));
                }
            }
        }

        return new GeminiProposedActionDraft(
                actionType,
                parseUuid(node.path("slotId").asText(null)),
                parseUuid(node.path("pickupPointId").asText(null)),
                blankToNull(node.path("vendorId").asText(null)),
                parseDate(node.path("targetDeliveryDate").asText(null)),
                parseTime(node.path("requestedStartTime").asText(null)),
                parseTime(node.path("requestedEndTime").asText(null)),
                blankToNull(node.path("preferredCategory").asText(null)),
                blankToNull(node.path("couponCode").asText(null)),
                items,
                blankToNull(node.path("summary").asText(null))
        );
    }

    private String stripMarkdownFence(String text) {
        if (text.startsWith("```")) {
            int firstNewline = text.indexOf('\n');
            int lastFence = text.lastIndexOf("```");
            if (firstNewline > 0 && lastFence > firstNewline) {
                return text.substring(firstNewline + 1, lastFence).trim();
            }
        }
        return text;
    }

    private String blankToNull(String val) {
        return val == null || val.isBlank() ? null : val.trim();
    }

    private UUID parseUuid(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return UUID.fromString(raw.trim());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private LocalDate parseDate(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalDate.parse(raw.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private LocalTime parseTime(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalTime.parse(raw.trim());
        } catch (Exception e) {
            return null;
        }
    }
}

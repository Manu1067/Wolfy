package com.wolfy.backend.foxy;

import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyActionType;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyConversationTurn;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/**
 * Abstraction over Google Gemini generateContent API so production calls use official HTTP endpoints
 * and automated tests can mock responses or simulate outages cleanly.
 */
public interface GeminiClient {

    record GeminiProposedActionDraft(
            FoxyActionType actionType,
            UUID slotId,
            UUID pickupPointId,
            String vendorId,
            LocalDate targetDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            String preferredCategory,
            String couponCode,
            List<QuoteLineItemRequest> items,
            String summary
    ) {
    }

    record GeminiStructuredReply(
            String answer,
            String intent,
            List<String> suggestedFollowUps,
            GeminiProposedActionDraft proposedAction,
            String modelUsed
    ) {
    }

    GeminiStructuredReply generateCampusReply(
            String systemInstruction,
            String campusContextJson,
            List<FoxyConversationTurn> sanitizedHistory,
            String sanitizedStudentMessage
    );
}

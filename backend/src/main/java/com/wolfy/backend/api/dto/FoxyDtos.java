package com.wolfy.backend.api.dto;

import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class FoxyDtos {

    private FoxyDtos() {
    }

    public enum FoxyActionType {
        NONE,
        PLACE_SCHEDULED_ORDER,
        SUBMIT_SLOT_INTEREST,
        SUBMIT_FLEXIBLE_REQUEST
    }

    public record FoxyConversationTurn(
            @NotBlank String role,
            @NotBlank @Size(max = 1200) String text
    ) {
    }

    public record FoxyChatRequest(
            @NotBlank(message = "Message is required")
            @Size(max = 600, message = "Message must be 600 characters or fewer")
            String message,
            @Valid
            List<FoxyConversationTurn> history,
            @Size(max = 16)
            String locale
    ) {
    }

    public record FoxyProposedActionView(
            FoxyActionType actionType,
            boolean requiresExplicitConfirmation,
            String summary,
            UUID slotId,
            String slotName,
            UUID pickupPointId,
            String pickupPointName,
            String vendorId,
            String vendorName,
            LocalDate targetDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            String preferredCategory,
            String couponCode,
            List<QuoteLineItemRequest> items,
            BigDecimal quotedSubtotalInr,
            BigDecimal quotedDeliveryFeeInr,
            BigDecimal quotedDiscountInr,
            BigDecimal quotedTotalInr,
            String disclosureNote,
            boolean mockData
    ) {
    }

    public record FoxyChatResponse(
            String answer,
            String intent,
            String modelUsed,
            boolean geminiConnected,
            boolean mockCatalogReferenced,
            List<String> suggestedFollowUps,
            FoxyProposedActionView proposedAction,
            Instant timestamp
    ) {
    }

    public record FoxyStatusResponse(
            boolean geminiConfigured,
            String model,
            UUID collegeId,
            String collegeName,
            String campusCode,
            CollegeOnboardingStatus collegeOnboardingStatus,
            CollegeServiceabilityStatus collegeServiceabilityStatus,
            boolean studentCollegeVerified,
            boolean mockCatalogActive,
            int activeOrdersCount,
            int upcomingSlotsCount,
            int eligibleBenefitsCount,
            List<String> quickPrompts,
            List<String> extensibleCapabilities
    ) {
    }

    public record FoxyConfirmActionRequest(
            @NotNull(message = "actionType is required")
            FoxyActionType actionType,
            @NotNull(message = "Explicit confirmation is required")
            Boolean confirmAction,
            UUID slotId,
            UUID pickupPointId,
            String vendorId,
            LocalDate targetDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            @Size(max = 80)
            String preferredCategory,
            @Size(max = 48)
            String couponCode,
            @Size(max = 300)
            String note,
            @Valid
            List<QuoteLineItemRequest> items
    ) {
    }

    public record FoxyConfirmActionResponse(
            boolean executed,
            FoxyActionType actionType,
            String message,
            UUID orderId,
            String orderNumber,
            UUID interestId,
            UUID flexibleRequestId,
            String flexibleRequestNumber
    ) {
    }
}

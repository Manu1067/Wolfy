package com.wolfy.backend.api.dto;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderItemView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuotedLineItemView;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.FlexibleOffSlotRequest;
import com.wolfy.backend.domain.FlexibleOffSlotRequestStatus;
import com.wolfy.backend.domain.FlexibleOffSlotStatusHistory;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public final class FlexibleOffSlotDtos {

    private FlexibleOffSlotDtos() {
    }

    public record FlexibleOffSlotQuoteRequest(
            UUID slotId,
            @NotNull(message = "pickupPointId is required")
            UUID pickupPointId,
            @NotBlank(message = "vendorId is required")
            String vendorId,
            @NotNull(message = "requestedDeliveryDate is required")
            LocalDate requestedDeliveryDate,
            @NotNull(message = "requestedStartTime is required")
            LocalTime requestedStartTime,
            @NotNull(message = "requestedEndTime is required")
            LocalTime requestedEndTime,
            @NotEmpty(message = "Select at least one food item")
            @Valid
            List<QuoteLineItemRequest> items
    ) {
    }

    public record FlexibleOffSlotQuoteResponse(
            boolean validForRequest,
            List<String> unavailableItems,
            UUID slotId,
            String slotName,
            UUID pickupPointId,
            String pickupPointName,
            LocalDate requestedDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            String demandWindowKey,
            String vendorId,
            String vendorName,
            String providerSource,
            boolean mockData,
            BigDecimal itemSubtotalInr,
            BigDecimal eligibleOrderValueInr,
            BigDecimal baseDeliveryFeeInr,
            BigDecimal additionalOffSlotFeeInr,
            BigDecimal totalEstimatedPayableInr,
            BigDecimal currentCombinedDemandInr,
            BigDecimal projectedCombinedDemandInr,
            BigDecimal illustrativeThresholdInr,
            BigDecimal remainingToThresholdInr,
            boolean thresholdSignalReached,
            long participatingStudentsCount,
            boolean duplicateActiveRequestExists,
            String feeDisclosure,
            String fulfillmentDisclaimer,
            List<QuotedLineItemView> items
    ) {
    }

    public record SubmitFlexibleOffSlotRequest(
            UUID slotId,
            @NotNull(message = "pickupPointId is required")
            UUID pickupPointId,
            @NotBlank(message = "vendorId is required")
            String vendorId,
            @NotNull(message = "requestedDeliveryDate is required")
            LocalDate requestedDeliveryDate,
            @NotNull(message = "requestedStartTime is required")
            LocalTime requestedStartTime,
            @NotNull(message = "requestedEndTime is required")
            LocalTime requestedEndTime,
            @Size(max = 300, message = "Note must be 300 characters or fewer")
            String studentNote,
            @NotNull(message = "Explicit request confirmation is required")
            Boolean userConfirmed,
            @NotEmpty(message = "Select at least one food item")
            @Valid
            List<QuoteLineItemRequest> items
    ) {
    }

    public record FlexibleOffSlotDemandWindowSummary(
            LocalDate deliveryDate,
            String demandWindowKey,
            UUID slotId,
            String slotName,
            LocalTime windowStart,
            LocalTime windowEnd,
            BigDecimal combinedDemandInr,
            BigDecimal illustrativeThresholdInr,
            BigDecimal remainingToThresholdInr,
            boolean thresholdSignalReached,
            long activeRequestsCount,
            long participatingStudentsCount,
            long confirmedRequestsCount,
            BigDecimal baseDeliveryFeeInr,
            BigDecimal additionalOffSlotFeeInr,
            String policyNotice
    ) {
    }

    public record FlexibleOffSlotHistoryView(
            UUID id,
            FlexibleOffSlotRequestStatus previousStatus,
            FlexibleOffSlotRequestStatus newStatus,
            String milestoneLabel,
            String note,
            String actorRole,
            Instant createdAt
    ) {
        public static FlexibleOffSlotHistoryView from(FlexibleOffSlotStatusHistory h) {
            return new FlexibleOffSlotHistoryView(
                    h.getId(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getMilestoneLabel(),
                    h.getNote(),
                    h.getActorRole(),
                    h.getCreatedAt()
            );
        }
    }

    public record FlexibleOffSlotRequestView(
            UUID id,
            String requestNumber,
            UUID collegeId,
            String collegeName,
            UUID slotId,
            String slotName,
            UUID pickupPointId,
            String pickupPointName,
            UUID deliveryBatchId,
            String deliveryBatchReference,
            CampusDeliveryBatchStatus deliveryBatchStatus,
            LocalDate requestedDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            String demandWindowKey,
            String vendorId,
            String vendorName,
            String providerSource,
            boolean mockRequest,
            FlexibleOffSlotRequestStatus status,
            boolean studentCancellable,
            boolean fulfillmentConfirmed,
            Instant fulfillmentConfirmedAt,
            String decisionReason,
            String studentNote,
            BigDecimal itemSubtotalInr,
            BigDecimal baseDeliveryFeeInr,
            BigDecimal additionalOffSlotFeeInr,
            BigDecimal totalEstimatedPayableInr,
            BigDecimal illustrativeThresholdInr,
            BigDecimal currentWindowCombinedDemandInr,
            BigDecimal remainingToThresholdInr,
            boolean thresholdSignalReached,
            long windowParticipatingStudentsCount,
            List<CampusOrderItemView> items,
            List<FlexibleOffSlotHistoryView> history,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static FlexibleOffSlotRequestView from(
                FlexibleOffSlotRequest r,
                BigDecimal liveWindowDemand,
                long liveStudentsCount,
                List<FlexibleOffSlotHistoryView> history) {

            BigDecimal threshold = r.getIllustrativeThresholdInr();
            BigDecimal individualEligible = r.getItemSubtotalInr();

            // Eligibility is based only on this student's own food subtotal.
            // The threshold must be exceeded, not merely met.
            boolean eligible = individualEligible.compareTo(threshold) > 0;

            BigDecimal remaining = eligible
                    ? BigDecimal.ZERO
                    : threshold.subtract(individualEligible).max(BigDecimal.ZERO);

            return new FlexibleOffSlotRequestView(
                    r.getId(),
                    r.getRequestNumber(),
                    r.getCollege().getId(),
                    r.getCollege().getName(),
                    r.getSlot().getId(),
                    r.getSlot().getSlotName(),
                    r.getPickupPoint().getId(),
                    r.getPickupPoint().getName(),
                    r.getDeliveryBatch() != null ? r.getDeliveryBatch().getId() : null,
                    r.getDeliveryBatch() != null ? r.getDeliveryBatch().getBatchReference() : null,
                    r.getDeliveryBatch() != null ? r.getDeliveryBatch().getStatus() : null,
                    r.getRequestedDeliveryDate(),
                    r.getRequestedStartTime(),
                    r.getRequestedEndTime(),
                    r.getDemandWindowKey(),
                    r.getVendorId(),
                    r.getVendorName(),
                    r.getProviderSource(),
                    r.isMockRequest(),
                    r.getStatus(),
                    r.getStatus().isStudentCancellable(),
                    r.isFulfillmentConfirmed(),
                    r.getFulfillmentConfirmedAt(),
                    r.getDecisionReason(),
                    r.getStudentNote(),
                    r.getItemSubtotalInr(),
                    r.getBaseDeliveryFeeInr(),
                    r.getAdditionalOffSlotFeeInr(),
                    r.getTotalEstimatedPayableInr(),
                    threshold,
                    liveWindowDemand,
                    remaining,
                    eligible,
                    liveStudentsCount,
                    r.getItems().stream()
                            .map(i -> new CampusOrderItemView(
                                    i.getId(),
                                    i.getItemId(),
                                    i.getItemName(),
                                    i.getCategory(),
                                    i.isVeg(),
                                    i.getQuantity(),
                                    i.getUnitPriceInr(),
                                    i.getLineTotalInr()))
                            .toList(),
                    history,
                    r.getCreatedAt(),
                    r.getUpdatedAt()
            );
        }
    }

    public record StudentFlexibleOffSlotWorkspaceResponse(
            FlexibleOffSlotDemandWindowSummary selectedWindowSummary,
            List<FlexibleOffSlotRequestView> myRequests
    ) {
    }

    public record AdminFlexibleOffSlotRequestView(
            UUID id,
            String requestNumber,
            UUID studentId,
            String studentName,
            String studentEmail,
            UUID slotId,
            String slotName,
            UUID pickupPointId,
            String pickupPointName,
            UUID deliveryBatchId,
            String deliveryBatchReference,
            LocalDate requestedDeliveryDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            String demandWindowKey,
            String vendorId,
            String vendorName,
            FlexibleOffSlotRequestStatus status,
            boolean fulfillmentConfirmed,
            Instant fulfillmentConfirmedAt,
            String decisionReason,
            BigDecimal itemSubtotalInr,
            BigDecimal baseDeliveryFeeInr,
            BigDecimal additionalOffSlotFeeInr,
            BigDecimal totalEstimatedPayableInr,
            boolean thresholdSignalReached,
            int totalItemCount,
            Instant createdAt
    ) {
    }

    public record ReviewFlexibleOffSlotRequest(
            @NotNull(message = "targetStatus is required")
            FlexibleOffSlotRequestStatus targetStatus,
            @Size(max = 500, message = "Decision reason must be 500 characters or fewer")
            String reason
    ) {
    }

    public record CreateFlexibleBatchRequest(
            @NotNull(message = "deliveryDate is required")
            LocalDate deliveryDate,
            UUID pickupPointId,
            @Size(max = 80)
            String vendorId,
            @Size(max = 160)
            String vendorName,
            @Size(max = 500)
            String operationalNotes,
            @NotEmpty(message = "Select at least one confirmed flexible request")
            List<UUID> requestIds
    ) {
    }

    public record FlexibleDeliveryBatchView(
            UUID id,
            String batchReference,
            UUID collegeId,
            CampusSlotType batchMode,
            LocalDate deliveryDate,
            LocalTime windowStart,
            LocalTime windowEnd,
            UUID pickupPointId,
            String pickupPointName,
            String vendorId,
            String vendorName,
            CampusDeliveryBatchStatus status,
            Set<CampusDeliveryBatchStatus> allowedNextStatuses,
            String operationalNotes,
            int requestCount,
            BigDecimal totalEstimatedValueInr,
            String itemSummary,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CollegeFlexibleOffSlotOverviewResponse(
            UUID collegeId,
            String collegeName,
            LocalDate selectedDate,
            FlexibleOffSlotDemandWindowSummary windowSummary,
            long gatheringOrReviewCount,
            long confirmedCount,
            long activeBatchesCount,
            long completedCount,
            long rejectedOrCancelledCount,
            List<AdminFlexibleOffSlotRequestView> requests,
            List<FlexibleDeliveryBatchView> flexibleBatches
    ) {
    }
}
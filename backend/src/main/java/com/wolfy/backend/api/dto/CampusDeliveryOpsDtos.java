package com.wolfy.backend.api.dto;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.domain.CampusBatchStatusHistory;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusOrderStatusHistory;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.SlotExceptionType;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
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

public final class CampusDeliveryOpsDtos {

    private CampusDeliveryOpsDtos() {
    }

    public record SlotOccurrenceView(
            UUID id,
            UUID collegeId,
            UUID slotId,
            String slotCode,
            String slotName,
            CampusSlotType slotType,
            LocalDate deliveryDate,
            LocalTime startTime,
            LocalTime endTime,
            String timezone,
            Instant cutoffAt,
            SlotOccurrenceStatus status,
            boolean openForOrdering,
            String closureReason,
            UUID pickupPointId,
            String pickupPointName,
            String pickupPointInstructions,
            Long activeOrderCount
    ) {
    }

    public record CloseOccurrenceRequest(
            @NotBlank(message = "A closure reason is required")
            @Size(max = 500, message = "Closure reason must be 500 characters or fewer")
            String reason,
            SlotOccurrenceStatus targetStatus
    ) {
    }

    public record CreateSlotExceptionRequest(
            UUID slotId,
            @NotNull(message = "exceptionDate is required")
            LocalDate exceptionDate,
            @NotNull(message = "exceptionType is required")
            SlotExceptionType exceptionType,
            @NotBlank(message = "Reason is required")
            @Size(max = 300, message = "Reason must be 300 characters or fewer")
            String reason
    ) {
    }

    public record SlotExceptionView(
            UUID id,
            UUID collegeId,
            UUID slotId,
            String slotName,
            LocalDate exceptionDate,
            SlotExceptionType exceptionType,
            String reason,
            Instant createdAt
    ) {
    }

    public record CreateDeliveryBatchRequest(
            @NotNull(message = "occurrenceId is required")
            UUID occurrenceId,
            UUID pickupPointId,
            @Size(max = 80)
            String vendorId,
            @Size(max = 160)
            String vendorName,
            @Size(max = 500)
            String operationalNotes,
            List<UUID> orderIds
    ) {
    }

    public record AssignBatchOrdersRequest(
            @NotEmpty(message = "Provide at least one orderId")
            List<UUID> orderIds
    ) {
    }

    public record UpdateBatchStatusRequest(
            @NotNull(message = "status is required")
            CampusDeliveryBatchStatus status,
            @Size(max = 500, message = "Operational note is too long")
            String operationalNote
    ) {
    }

    public record BatchStatusHistoryView(
            UUID id,
            String actorEmail,
            String actorRole,
            CampusDeliveryBatchStatus previousStatus,
            CampusDeliveryBatchStatus newStatus,
            String operationalNote,
            Instant createdAt
    ) {
        public static BatchStatusHistoryView from(CampusBatchStatusHistory h) {
            return new BatchStatusHistoryView(
                    h.getId(),
                    h.getActorEmail(),
                    h.getActorRole(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getOperationalNote(),
                    h.getCreatedAt()
            );
        }
    }

    public record CampusDeliveryBatchSummaryView(
            UUID id,
            String batchReference,
            UUID collegeId,
            UUID occurrenceId,
            UUID slotId,
            String slotName,
            CampusSlotType slotType,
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
            int orderCount,
            int totalItemCount,
            BigDecimal totalPayableInr,
            String itemSummary,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record CampusDeliveryBatchDetailResponse(
            CampusDeliveryBatchSummaryView batch,
            List<CampusOrderView> orders,
            List<BatchStatusHistoryView> history
    ) {
    }

    public record CampusDeliveryOverviewResponse(
            UUID collegeId,
            String collegeName,
            String timezone,
            LocalDate todayDate,
            long awaitingCampusArrivalCount,
            long atPickupPointCount,
            long completedOrderCount,
            long cancelledOrderCount,
            List<SlotOccurrenceView> upcomingOccurrences,
            List<CampusDeliveryBatchSummaryView> batches,
            List<CampusOrderView> unassignedOrders,
            List<CampusOrderView> collegeOrders,
            List<SlotExceptionView> upcomingExceptions
    ) {
    }

    public record OrderTimelineStepView(
            UUID id,
            CampusOrderStatus previousStatus,
            CampusOrderStatus newStatus,
            String milestoneLabel,
            String note,
            Instant createdAt
    ) {
        public static OrderTimelineStepView from(CampusOrderStatusHistory h) {
            return new OrderTimelineStepView(
                    h.getId(),
                    h.getPreviousStatus(),
                    h.getNewStatus(),
                    h.getMilestoneLabel(),
                    h.getNote(),
                    h.getCreatedAt()
            );
        }
    }

    public record StudentBatchProgressView(
            String batchReference,
            CampusDeliveryBatchStatus batchStatus,
            String friendlyStageLabel,
            LocalTime windowStart,
            LocalTime windowEnd
    ) {
    }

    public record StudentOrderDeliveryStatusResponse(
            CampusOrderView order,
            String friendlyStatusTitle,
            String friendlyStatusDescription,
            String pickupInstructions,
            boolean readyForCollection,
            boolean collected,
            StudentBatchProgressView batchProgress,
            List<OrderTimelineStepView> timeline
    ) {
    }
}

package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class CampusPoolDtos {

    private CampusPoolDtos() {
    }

    public record CategoryDemandCount(
            String category,
            long confirmedOrderItemCount,
            long planningInterestCount
    ) {
    }

    public record BatchStageSummary(
            String batchReference,
            CampusDeliveryBatchStatus status,
            int orderCount
    ) {
    }

    public record ScheduledSlotPoolView(
            UUID slotId,
            UUID occurrenceId,
            String slotCode,
            String slotName,
            LocalDate deliveryDate,
            LocalTime startTime,
            LocalTime endTime,
            Instant cutoffAt,
            SlotOccurrenceStatus occurrenceStatus,
            boolean openForOrdering,
            String closureReason,
            UUID pickupPointId,
            String pickupPointName,
            String pickupPointLandmark,
            long confirmedOrdersCount,
            long planningInterestCount,
            BigDecimal aggregateOrderValueInr,
            List<CategoryDemandCount> categoryDemand,
            List<BatchStageSummary> batchProgress,
            boolean noMinimumRequired,
            String scheduledRuleSummary,
            boolean studentHasConfirmedOrder,
            UUID studentInterestId,
            String studentInterestCategory,
            String studentInterestNote
    ) {
    }

    public record FlexibleOffSlotPoolView(
            UUID slotId,
            UUID occurrenceId,
            String slotName,
            LocalDate deliveryDate,
            LocalTime startTime,
            LocalTime endTime,
            boolean openForOrdering,
            String pickupPointName,
            long confirmedOffSlotOrdersCount,
            long participatingStudentsCount,
            long planningInterestCount,
            BigDecimal combinedOffSlotDemandInr,
            BigDecimal illustrativeThresholdInr,
            BigDecimal remainingToThresholdInr,
            boolean thresholdMet,
            BigDecimal optionalAdditionalDeliveryChargeInr,
            String disclaimer,
            UUID studentInterestId,
            String studentInterestCategory
    ) {
    }

    public record StudentCampusPoolResponse(
            UUID collegeId,
            String collegeName,
            String campusCode,
            String timezone,
            LocalDate selectedDate,
            CollegeOnboardingStatus collegeOnboardingStatus,
            CollegeServiceabilityStatus collegeServiceabilityStatus,
            List<ScheduledSlotPoolView> scheduledSlots,
            FlexibleOffSlotPoolView flexibleOffSlotPool,
            List<CategoryDemandCount> overallCategoryDemand
    ) {
    }

    public record DailyDemandTrendPoint(
            LocalDate date,
            long confirmedOrdersCount,
            long planningInterestsCount,
            BigDecimal confirmedOrderValueInr,
            BigDecimal scheduledOrderValueInr,
            BigDecimal offSlotOrderValueInr
    ) {
    }

    public record SlotAnalyticsRow(
            UUID slotId,
            String slotCode,
            String slotName,
            CampusSlotType slotType,
            LocalTime startTime,
            LocalTime endTime,
            long confirmedOrdersCount,
            long planningInterestCount,
            BigDecimal aggregateOrderValueInr
    ) {
    }

    public record CollegePoolAnalyticsResponse(
            UUID collegeId,
            String collegeName,
            LocalDate selectedDate,
            long todayConfirmedOrdersCount,
            long todayPlanningInterestsCount,
            BigDecimal todayConfirmedOrderValueInr,
            long weeklyConfirmedOrdersCount,
            long weeklyPlanningInterestsCount,
            BigDecimal weeklyConfirmedOrderValueInr,
            long activeDeliveryBatchesCount,
            long completedDeliveriesCount,
            FlexibleOffSlotPoolView todayOffSlotPool,
            List<SlotAnalyticsRow> demandBySlot,
            List<CategoryDemandCount> categoryPreferences,
            List<DailyDemandTrendPoint> historicalTrend
    ) {
    }

    public record CollegeActivityRow(
            UUID collegeId,
            String collegeName,
            String campusCode,
            CollegeOnboardingStatus onboardingStatus,
            CollegeServiceabilityStatus serviceabilityStatus,
            long activeSlotCount,
            long confirmedOrdersLast7Days,
            long planningInterestsLast7Days,
            BigDecimal orderValueLast7DaysInr,
            BigDecimal offSlotDemandLast7DaysInr,
            long completedDeliveriesTotal
    ) {
    }

    public record PlatformPoolAnalyticsResponse(
            LocalDate todayDate,
            long totalCollegesCount,
            long verifiedCollegesCount,
            long serviceableCollegesCount,
            long activeCampusDeliverySlotsCount,
            long totalConfirmedOrdersLast7Days,
            long totalPlanningInterestsLast7Days,
            BigDecimal totalOrderValueLast7DaysInr,
            BigDecimal totalFlexibleOffSlotDemandLast7DaysInr,
            List<CategoryDemandCount> topCategoriesLast7Days,
            List<DailyDemandTrendPoint> platformTrendLast7Days,
            List<CollegeActivityRow> collegeActivity
    ) {
    }
}

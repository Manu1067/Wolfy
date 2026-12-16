package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.CampusFoodProviderMode;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderItem;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.PlatformOrderingConfig;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class CampusOrderingDtos {

    private CampusOrderingDtos() {
    }

    public record CampusFoodItemSpec(
            String id,
            String vendorId,
            String category,
            String name,
            String description,
            BigDecimal priceInr,
            boolean veg,
            boolean inStock,
            boolean mockData
    ) {
    }

    public record CampusFoodVendorView(
            String id,
            String name,
            List<String> cuisines,
            String prepTimeLabel,
            String providerSource,
            boolean mockData,
            boolean availableForCollege
    ) {
    }

    public record CampusVendorMenuView(
            CampusFoodVendorView vendor,
            String providerDisclaimer,
            List<CampusFoodItemSpec> items
    ) {
    }

    public record PickupPointView(
            UUID id,
            UUID collegeId,
            String name,
            String landmarkDetails,
            boolean defaultPoint,
            boolean active
    ) {
    }

    public record DeliverySlotView(
            UUID id,
            UUID collegeId,
            String slotCode,
            String slotName,
            CampusSlotType slotType,
            LocalTime startTime,
            LocalTime endTime,
            int cutoffMinutesBefore,
            BigDecimal baseDeliveryFeeInr,
            BigDecimal verifiedStudentDeliveryFeeInr,
            BigDecimal verifiedStudentDiscountPct,
            BigDecimal offSlotThresholdInr,
            String operatingDays,
            LocalDate effectiveStartDate,
            LocalDate effectiveEndDate,
            UUID defaultPickupPointId,
            boolean paused,
            boolean active,
            long todayInterestCount,
            long todayOrderCount
    ) {
    }

    public record OffSlotDemandProgress(
            LocalDate targetDate,
            BigDecimal combinedDemandInr,
            BigDecimal thresholdInr,
            boolean thresholdMet,
            long orderCount
    ) {
    }

    public record StudentOrderingContextResponse(
            UUID collegeId,
            String collegeName,
            String campusCode,
            CollegeOnboardingStatus collegeOnboardingStatus,
            CollegeServiceabilityStatus collegeServiceabilityStatus,
            boolean studentCollegeVerified,
            boolean eligibleForVerifiedBenefits,
            String benefitStatusMessage,
            CampusFoodProviderMode activeProvider,
            boolean mockCatalogActive,
            String providerDisclaimer,
            boolean personalSwiggyConnected,
            List<PickupPointView> pickupPoints,
            List<DeliverySlotView> deliverySlots,
            OffSlotDemandProgress todayOffSlotDemand
    ) {
    }

    public record QuoteLineItemRequest(
            @NotBlank(message = "itemId is required")
            String itemId,
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 25, message = "Maximum quantity per item is 25")
            int quantity
    ) {
    }

    public record CampusCartQuoteRequest(
            @NotNull(message = "slotId is required")
            UUID slotId,
            @NotNull(message = "pickupPointId is required")
            UUID pickupPointId,
            @NotBlank(message = "vendorId is required")
            String vendorId,
            LocalDate targetDeliveryDate,
            @Size(max = 48, message = "Coupon code is too long")
            String couponCode,
            @NotEmpty(message = "Select at least one food item")
            @Valid
            List<QuoteLineItemRequest> items
    ) {
        public CampusCartQuoteRequest(
                UUID slotId,
                UUID pickupPointId,
                String vendorId,
                LocalDate targetDeliveryDate,
                List<QuoteLineItemRequest> items) {
            this(slotId, pickupPointId, vendorId, targetDeliveryDate, null, items);
        }
    }

    public record QuotedLineItemView(
            String itemId,
            String itemName,
            String category,
            boolean veg,
            boolean inStock,
            int quantity,
            BigDecimal unitPriceInr,
            BigDecimal lineTotalInr
    ) {
    }

    public record CampusCartQuoteResponse(
            boolean validForOrder,
            List<String> unavailableItems,
            UUID slotId,
            String slotName,
            CampusSlotType orderMode,
            UUID pickupPointId,
            String pickupPointName,
            LocalDate targetDeliveryDate,
            String vendorId,
            String vendorName,
            String providerSource,
            boolean mockData,
            BigDecimal itemSubtotalInr,
            BigDecimal deliveryFeeInr,
            BigDecimal benefitDiscountInr,
            BigDecimal promoDiscountInr,
            BigDecimal deliveryFeeSavedInr,
            UUID appliedOfferId,
            String appliedOfferCode,
            String appliedOfferTitle,
            BigDecimal totalPayableInr,
            boolean verifiedBenefitApplied,
            String benefitSummary,
            boolean thresholdApplicable,
            BigDecimal offSlotThresholdInr,
            BigDecimal projectedOffSlotDemandInr,
            boolean offSlotThresholdMet,
            List<QuotedLineItemView> items
    ) {
    }

    public record PlaceCampusOrderRequest(
            @NotNull(message = "slotId is required")
            UUID slotId,
            @NotNull(message = "pickupPointId is required")
            UUID pickupPointId,
            @NotBlank(message = "vendorId is required")
            String vendorId,
            LocalDate targetDeliveryDate,
            @Size(max = 48, message = "Coupon code is too long")
            String couponCode,
            @NotEmpty(message = "At least one item is required")
            @Valid
            List<QuoteLineItemRequest> items,
            @Size(max = 300, message = "Order note must be 300 characters or fewer")
            String note,
            @NotNull(message = "Explicit order confirmation is required")
            Boolean userConfirmed
    ) {
    }

    public record CampusOrderItemView(
            UUID id,
            String itemId,
            String itemName,
            String category,
            boolean veg,
            int quantity,
            BigDecimal unitPriceInr,
            BigDecimal lineTotalInr
    ) {
        public static CampusOrderItemView from(CampusOrderItem item) {
            return new CampusOrderItemView(
                    item.getId(),
                    item.getItemId(),
                    item.getItemName(),
                    item.getCategory(),
                    item.isVeg(),
                    item.getQuantity(),
                    item.getUnitPriceInr(),
                    item.getLineTotalInr()
            );
        }
    }

    public record CampusOrderView(
            UUID id,
            String orderNumber,
            UUID studentId,
            String studentName,
            UUID collegeId,
            String collegeName,
            UUID slotId,
            String slotName,
            CampusSlotType orderMode,
            LocalTime slotStartTime,
            LocalTime slotEndTime,
            UUID pickupPointId,
            String pickupPointName,
            UUID occurrenceId,
            UUID deliveryBatchId,
            String deliveryBatchReference,
            com.wolfy.backend.domain.CampusDeliveryBatchStatus deliveryBatchStatus,
            Instant collectedAt,
            LocalDate targetDeliveryDate,
            String vendorId,
            String vendorName,
            String providerSource,
            boolean mockOrder,
            CampusOrderStatus status,
            BigDecimal itemSubtotalInr,
            BigDecimal deliveryFeeInr,
            BigDecimal benefitDiscountInr,
            BigDecimal promoDiscountInr,
            BigDecimal deliveryFeeSavedInr,
            String appliedOfferCode,
            BigDecimal totalPayableInr,
            boolean verifiedBenefitApplied,
            String benefitSummary,
            BigDecimal offSlotThresholdInr,
            BigDecimal offSlotCombinedDemandInr,
            String note,
            Instant createdAt,
            List<CampusOrderItemView> items
    ) {
        public static CampusOrderView from(CampusOrder order) {
            return new CampusOrderView(
                    order.getId(),
                    order.getOrderNumber(),
                    order.getStudent().getId(),
                    order.getStudent().getDisplayName(),
                    order.getCollege().getId(),
                    order.getCollege().getName(),
                    order.getSlot().getId(),
                    order.getSlot().getSlotName(),
                    order.getOrderMode(),
                    order.getSlot().getStartTime(),
                    order.getSlot().getEndTime(),
                    order.getPickupPoint().getId(),
                    order.getPickupPoint().getName(),
                    order.getOccurrence() != null ? order.getOccurrence().getId() : null,
                    order.getDeliveryBatch() != null ? order.getDeliveryBatch().getId() : null,
                    order.getDeliveryBatch() != null ? order.getDeliveryBatch().getBatchReference() : null,
                    order.getDeliveryBatch() != null ? order.getDeliveryBatch().getStatus() : null,
                    order.getCollectedAt(),
                    order.getTargetDeliveryDate(),
                    order.getVendorId(),
                    order.getVendorName(),
                    order.getProviderSource(),
                    order.isMockOrder(),
                    order.getStatus(),
                    order.getItemSubtotalInr(),
                    order.getDeliveryFeeInr(),
                    order.getBenefitDiscountInr(),
                    order.getPromoDiscountInr(),
                    order.getDeliveryFeeSavedInr(),
                    order.getAppliedOfferCode(),
                    order.getTotalPayableInr(),
                    order.isVerifiedBenefitApplied(),
                    order.getBenefitSummary(),
                    order.getOffSlotThresholdInr(),
                    order.getOffSlotCombinedDemandInr(),
                    order.getNote(),
                    order.getCreatedAt(),
                    order.getItems().stream().map(CampusOrderItemView::from).toList()
            );
        }
    }

    public record SubmitSlotInterestRequest(
            @NotNull(message = "slotId is required")
            UUID slotId,
            LocalDate targetDate,
            @Size(max = 80, message = "Preferred category is too long")
            String preferredCategory,
            @Size(max = 300, message = "Note is too long")
            String note
    ) {
    }

    public record SlotInterestView(
            UUID id,
            UUID slotId,
            String slotName,
            CampusSlotType slotType,
            LocalDate targetDate,
            String preferredCategory,
            String note,
            Instant createdAt
    ) {
    }

    public record UpsertPickupPointRequest(
            @NotBlank(message = "Pickup point name is required")
            @Size(max = 160, message = "Pickup point name is too long")
            String name,
            @Size(max = 300, message = "Landmark details are too long")
            String landmarkDetails,
            Boolean defaultPoint,
            Boolean active
    ) {
    }

    public record UpsertDeliverySlotRequest(
            @NotBlank(message = "Slot code is required")
            @Size(max = 48, message = "Slot code is too long")
            String slotCode,
            @NotBlank(message = "Slot name is required")
            @Size(max = 120, message = "Slot name is too long")
            String slotName,
            @NotNull(message = "slotType is required")
            CampusSlotType slotType,
            @NotNull(message = "startTime is required")
            LocalTime startTime,
            @NotNull(message = "endTime is required")
            LocalTime endTime,
            @Min(0) @Max(360)
            Integer cutoffMinutesBefore,
            @NotNull @DecimalMin("0.00")
            BigDecimal baseDeliveryFeeInr,
            @NotNull @DecimalMin("0.00")
            BigDecimal verifiedStudentDeliveryFeeInr,
            @NotNull @DecimalMin("0.00") @DecimalMax("100.00")
            BigDecimal verifiedStudentDiscountPct,
            @DecimalMin("0.00")
            BigDecimal minOrderValueInr,
            @Min(1)
            Integer minStudentCount,
            @DecimalMin("0.00")
            BigDecimal offSlotThresholdInr,
            @Size(max = 64)
            String operatingDays,
            LocalDate effectiveStartDate,
            LocalDate effectiveEndDate,
            UUID defaultPickupPointId,
            Boolean paused,
            Boolean active
    ) {
    }

    public record UpdateCampusOrderStatusRequest(
            @NotNull(message = "status is required")
            CampusOrderStatus status
    ) {
    }

    public record SlotDemandMetricView(
            UUID slotId,
            String slotName,
            CampusSlotType slotType,
            LocalTime startTime,
            LocalTime endTime,
            long interestCountToday,
            long orderCountToday,
            BigDecimal offSlotThresholdInr
    ) {
    }

    public record CollegeOrderingOverviewResponse(
            UUID collegeId,
            String collegeName,
            CollegeOnboardingStatus onboardingStatus,
            CollegeServiceabilityStatus serviceabilityStatus,
            List<PickupPointView> pickupPoints,
            List<DeliverySlotView> slots,
            List<SlotDemandMetricView> todayDemandMetrics,
            OffSlotDemandProgress todayOffSlotDemand,
            List<CampusOrderView> recentOrders
    ) {
    }

    public record PlatformOrderingConfigView(
            CampusFoodProviderMode activeProvider,
            LocalTime defaultLunchStart,
            LocalTime defaultLunchEnd,
            LocalTime defaultEveningStart,
            LocalTime defaultEveningEnd,
            BigDecimal defaultScheduledDeliveryFeeInr,
            BigDecimal defaultVerifiedStudentDeliveryFeeInr,
            BigDecimal defaultVerifiedStudentDiscountPct,
            BigDecimal defaultOffSlotDeliveryFeeInr,
            BigDecimal defaultOffSlotDemandThresholdInr,
            boolean swiggyMcpEnabled,
            Instant updatedAt
    ) {
        public static PlatformOrderingConfigView from(PlatformOrderingConfig cfg, boolean swiggyEnabled) {
            return new PlatformOrderingConfigView(
                    cfg.getActiveProvider(),
                    cfg.getDefaultLunchStart(),
                    cfg.getDefaultLunchEnd(),
                    cfg.getDefaultEveningStart(),
                    cfg.getDefaultEveningEnd(),
                    cfg.getDefaultScheduledDeliveryFeeInr(),
                    cfg.getDefaultVerifiedStudentDeliveryFeeInr(),
                    cfg.getDefaultVerifiedStudentDiscountPct(),
                    cfg.getDefaultOffSlotDeliveryFeeInr(),
                    cfg.getDefaultOffSlotDemandThresholdInr(),
                    swiggyEnabled,
                    cfg.getUpdatedAt()
            );
        }
    }

    public record UpdatePlatformOrderingConfigRequest(
            @NotNull(message = "activeProvider is required")
            CampusFoodProviderMode activeProvider,
            @NotNull LocalTime defaultLunchStart,
            @NotNull LocalTime defaultLunchEnd,
            @NotNull LocalTime defaultEveningStart,
            @NotNull LocalTime defaultEveningEnd,
            @NotNull @DecimalMin("0.00") BigDecimal defaultScheduledDeliveryFeeInr,
            @NotNull @DecimalMin("0.00") BigDecimal defaultVerifiedStudentDeliveryFeeInr,
            @NotNull @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal defaultVerifiedStudentDiscountPct,
            @NotNull @DecimalMin("0.00") BigDecimal defaultOffSlotDeliveryFeeInr,
            @NotNull @DecimalMin("0.00") BigDecimal defaultOffSlotDemandThresholdInr
    ) {
    }
}

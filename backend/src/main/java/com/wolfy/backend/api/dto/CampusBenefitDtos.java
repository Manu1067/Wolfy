package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.BenefitRedemptionStatus;
import com.wolfy.backend.domain.CampusBenefitOffer;
import com.wolfy.backend.domain.CampusBenefitRedemption;
import com.wolfy.backend.domain.CampusBenefitScope;
import com.wolfy.backend.domain.CampusBenefitStatus;
import com.wolfy.backend.domain.CampusBenefitType;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class CampusBenefitDtos {

    private CampusBenefitDtos() {
    }

    public record BenefitOfferView(
            UUID id,
            String offerCode,
            String title,
            String description,
            CampusBenefitType benefitType,
            CampusBenefitScope scope,
            UUID targetCollegeId,
            String targetCollegeName,
            CampusSlotType applicableSlotType,
            boolean requiresCollegeVerified,
            boolean requiresCouponCode,
            BigDecimal discountPercentage,
            BigDecimal maxDiscountInr,
            BigDecimal fixedDiscountInr,
            BigDecimal reducedDeliveryFeeInr,
            BigDecimal minOrderSubtotalInr,
            LocalDate validFrom,
            LocalDate validUntil,
            Integer totalUsageLimit,
            Integer perStudentUsageLimit,
            int currentUsageCount,
            CampusBenefitStatus status,
            boolean expiredByDate,
            int studentUsedCount,
            boolean studentEligible,
            String eligibilityNote,
            Instant createdAt
    ) {
        public static BenefitOfferView from(
                CampusBenefitOffer o,
                boolean expiredByDate,
                int studentUsedCount,
                boolean studentEligible,
                String eligibilityNote) {
            return new BenefitOfferView(
                    o.getId(),
                    o.getOfferCode(),
                    o.getTitle(),
                    o.getDescription(),
                    o.getBenefitType(),
                    o.getScope(),
                    o.getTargetCollege() != null ? o.getTargetCollege().getId() : null,
                    o.getTargetCollege() != null ? o.getTargetCollege().getName() : null,
                    o.getApplicableSlotType(),
                    o.isRequiresCollegeVerified(),
                    o.isRequiresCouponCode(),
                    o.getDiscountPercentage(),
                    o.getMaxDiscountInr(),
                    o.getFixedDiscountInr(),
                    o.getReducedDeliveryFeeInr(),
                    o.getMinOrderSubtotalInr(),
                    o.getValidFrom(),
                    o.getValidUntil(),
                    o.getTotalUsageLimit(),
                    o.getPerStudentUsageLimit(),
                    o.getCurrentUsageCount(),
                    o.getStatus(),
                    expiredByDate,
                    studentUsedCount,
                    studentEligible,
                    eligibilityNote,
                    o.getCreatedAt()
            );
        }
    }

    public record BenefitRedemptionView(
            UUID id,
            UUID offerId,
            String offerCode,
            String offerTitle,
            CampusBenefitType benefitType,
            UUID orderId,
            String orderNumber,
            BigDecimal discountAppliedInr,
            BigDecimal deliveryFeeSavedInr,
            BenefitRedemptionStatus redemptionStatus,
            Instant createdAt
    ) {
        public static BenefitRedemptionView from(CampusBenefitRedemption r) {
            return new BenefitRedemptionView(
                    r.getId(),
                    r.getOffer().getId(),
                    r.getOfferCodeSnapshot(),
                    r.getOfferTitleSnapshot(),
                    r.getBenefitTypeSnapshot(),
                    r.getOrder().getId(),
                    r.getOrder().getOrderNumber(),
                    r.getDiscountAppliedInr(),
                    r.getDeliveryFeeSavedInr(),
                    r.getRedemptionStatus(),
                    r.getCreatedAt()
            );
        }
    }

    public record StudentBenefitsWalletResponse(
            UUID collegeId,
            String collegeName,
            CollegeOnboardingStatus collegeOnboardingStatus,
            CollegeServiceabilityStatus collegeServiceabilityStatus,
            boolean studentCollegeVerified,
            boolean eligibleForVerifiedBenefits,
            String eligibilitySummary,
            BigDecimal totalFoodSavingsInr,
            BigDecimal totalDeliverySavingsInr,
            List<BenefitOfferView> availableOffers,
            List<BenefitOfferView> ineligibleOffers,
            List<BenefitOfferView> expiredOffers,
            List<BenefitRedemptionView> redemptionHistory
    ) {
    }

    public record UpsertBenefitOfferRequest(
            @NotBlank(message = "Offer code is required")
            @Size(max = 48, message = "Offer code is too long")
            String offerCode,
            @NotBlank(message = "Offer title is required")
            @Size(max = 140, message = "Title is too long")
            String title,
            @Size(max = 500)
            String description,
            @NotNull(message = "benefitType is required")
            CampusBenefitType benefitType,
            CampusBenefitScope scope,
            UUID targetCollegeId,
            CampusSlotType applicableSlotType,
            Boolean requiresCollegeVerified,
            Boolean requiresCouponCode,
            @DecimalMin("0.00") @DecimalMax("100.00")
            BigDecimal discountPercentage,
            @DecimalMin("0.00")
            BigDecimal maxDiscountInr,
            @DecimalMin("0.00")
            BigDecimal fixedDiscountInr,
            @DecimalMin("0.00")
            BigDecimal reducedDeliveryFeeInr,
            @DecimalMin("0.00")
            BigDecimal minOrderSubtotalInr,
            @NotNull(message = "validFrom is required")
            LocalDate validFrom,
            @NotNull(message = "validUntil is required")
            LocalDate validUntil,
            @Min(1)
            Integer totalUsageLimit,
            @Min(1)
            Integer perStudentUsageLimit
    ) {
    }

    public record UpdateBenefitStatusRequest(
            @NotNull(message = "status is required")
            CampusBenefitStatus status
    ) {
    }

    public record AdminBenefitsOverviewResponse(
            long totalOffersCount,
            long activeOffersCount,
            long totalActiveRedemptions,
            BigDecimal totalFoodDiscountGivenInr,
            BigDecimal totalDeliverySavingsGivenInr,
            Long verifiedStudentsCount,
            Long totalStudentsCount,
            List<BenefitOfferView> offers,
            List<BenefitRedemptionView> recentRedemptions
    ) {
    }
}

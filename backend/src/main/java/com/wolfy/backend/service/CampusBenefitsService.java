package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CampusBenefitDtos.AdminBenefitsOverviewResponse;
import com.wolfy.backend.api.dto.CampusBenefitDtos.BenefitOfferView;
import com.wolfy.backend.api.dto.CampusBenefitDtos.BenefitRedemptionView;
import com.wolfy.backend.api.dto.CampusBenefitDtos.StudentBenefitsWalletResponse;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpdateBenefitStatusRequest;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpsertBenefitOfferRequest;
import com.wolfy.backend.domain.BenefitRedemptionStatus;
import com.wolfy.backend.domain.CampusBenefitOffer;
import com.wolfy.backend.domain.CampusBenefitRedemption;
import com.wolfy.backend.domain.CampusBenefitScope;
import com.wolfy.backend.domain.CampusBenefitStatus;
import com.wolfy.backend.domain.CampusBenefitType;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CampusBenefitOfferRepository;
import com.wolfy.backend.repository.CampusBenefitRedemptionRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Server-authoritative student benefits, coupon validation, discount calculation,
 * wallet visibility, and concurrency-safe redemption tracking.
 */
@Service
public class CampusBenefitsService {

    public record EvaluatedPromoResult(
            CampusBenefitOffer offer,
            BigDecimal promoFoodDiscountInr,
            BigDecimal adjustedDeliveryFeeInr,
            BigDecimal deliveryFeeSavedInr,
            String description
    ) {
        public static EvaluatedPromoResult none(BigDecimal originalDeliveryFee) {
            return new EvaluatedPromoResult(null, BigDecimal.ZERO, originalDeliveryFee, BigDecimal.ZERO, null);
        }
    }

    private final CampusBenefitOfferRepository offerRepository;
    private final CampusBenefitRedemptionRepository redemptionRepository;
    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final CampusDeliveryOperationsService operationsService;
    private final AuthAuditService auditService;
    private final Clock clock;

    public CampusBenefitsService(
            CampusBenefitOfferRepository offerRepository,
            CampusBenefitRedemptionRepository redemptionRepository,
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            CampusDeliveryOperationsService operationsService,
            AuthAuditService auditService,
            Clock clock) {
        this.offerRepository = offerRepository;
        this.redemptionRepository = redemptionRepository;
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.operationsService = operationsService;
        this.auditService = auditService;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Checkout Evaluation & Concurrency-Safe Redemption
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public EvaluatedPromoResult evaluateForCheckout(
            User student,
            College college,
            CampusSlotType slotType,
            BigDecimal itemSubtotal,
            BigDecimal baseSlotBenefitDiscount,
            BigDecimal currentDeliveryFee,
            String requestedCouponCode) {
        LocalDate today = LocalDate.now(clock.withZone(operationsService.resolveCollegeZone(college)));
        BigDecimal remainingFoodAmount = itemSubtotal.subtract(baseSlotBenefitDiscount).max(BigDecimal.ZERO);

        if (requestedCouponCode != null && !requestedCouponCode.isBlank()) {
            String normalizedCode = requestedCouponCode.trim().toUpperCase();
            CampusBenefitOffer offer = offerRepository.findByOfferCodeIgnoreCase(normalizedCode)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BENEFIT_NOT_FOUND",
                            "Promo code '" + normalizedCode + "' was not found"));
            validateOfferStrictForStudent(offer, student, college, slotType, itemSubtotal, today);
            return computeDiscountForOffer(offer, remainingFoodAmount, currentDeliveryFee);
        }

        // Automatic non-coupon eligible offers: pick the one yielding the greatest total savings
        EvaluatedPromoResult best = EvaluatedPromoResult.none(currentDeliveryFee);
        BigDecimal bestSavings = BigDecimal.ZERO;

        List<CampusBenefitOffer> activeOffers = offerRepository.findAllByStatusOrderByCreatedAtDesc(CampusBenefitStatus.ACTIVE);
        for (CampusBenefitOffer offer : activeOffers) {
            if (offer.isRequiresCouponCode()) {
                continue;
            }
            if (!isOfferEligibleQuietly(offer, student, college, slotType, itemSubtotal, today)) {
                continue;
            }
            EvaluatedPromoResult candidate = computeDiscountForOffer(offer, remainingFoodAmount, currentDeliveryFee);
            BigDecimal savings = candidate.promoFoodDiscountInr().add(candidate.deliveryFeeSavedInr());
            if (savings.compareTo(bestSavings) > 0) {
                bestSavings = savings;
                best = candidate;
            }
        }
        return best;
    }

    @Transactional
    public void recordRedemptionForOrder(
            CampusBenefitOffer offer,
            User student,
            College college,
            CampusOrder order,
            EvaluatedPromoResult eval) {
        if (offer == null) {
            return;
        }
        if (offer.getPerStudentUsageLimit() != null) {
            long used = redemptionRepository.countByOfferIdAndStudentIdAndRedemptionStatus(
                    offer.getId(), student.getId(), BenefitRedemptionStatus.APPLIED);
            if (used >= offer.getPerStudentUsageLimit()) {
                throw new ApiException(HttpStatus.CONFLICT, "OFFER_PER_STUDENT_LIMIT_REACHED",
                        "You have reached the redemption limit for offer " + offer.getOfferCode());
            }
        }

        int updatedRows = offerRepository.tryIncrementUsage(offer.getId());
        if (updatedRows == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "OFFER_USAGE_LIMIT_REACHED",
                    "Offer '" + offer.getOfferCode() + "' is no longer active or reached its usage limit");
        }

        CampusBenefitRedemption redemption = new CampusBenefitRedemption();
        redemption.setOffer(offer);
        redemption.setStudent(student);
        redemption.setCollege(college);
        redemption.setOrder(order);
        redemption.setOfferCodeSnapshot(offer.getOfferCode());
        redemption.setOfferTitleSnapshot(offer.getTitle());
        redemption.setBenefitTypeSnapshot(offer.getBenefitType());
        redemption.setDiscountAppliedInr(eval.promoFoodDiscountInr());
        redemption.setDeliveryFeeSavedInr(eval.deliveryFeeSavedInr());
        redemption.setRedemptionStatus(BenefitRedemptionStatus.APPLIED);
        redemptionRepository.saveAndFlush(redemption);
    }

    @Transactional
    public void reverseRedemptionForCancelledOrder(UUID orderId) {
        redemptionRepository.findByOrderIdAndRedemptionStatus(orderId, BenefitRedemptionStatus.APPLIED)
                .ifPresent(redemption -> {
                    redemption.setRedemptionStatus(BenefitRedemptionStatus.REVERSED);
                    redemptionRepository.save(redemption);
                    offerRepository.decrementUsage(redemption.getOffer().getId());
                });
    }

    // -------------------------------------------------------------------------
    // Student Benefits Wallet & History
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public StudentBenefitsWalletResponse getStudentWallet(WolfyPrincipal principal) {
        User student = userRepository.findWithCollegeById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Student account not found"));
        if (student.getCollege() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_NOT_ASSIGNED", "No college assigned to student");
        }
        College college = student.getCollege();
        LocalDate today = LocalDate.now(clock.withZone(operationsService.resolveCollegeZone(college)));

        boolean collegeVerified = college.getOnboardingStatus() == CollegeOnboardingStatus.VERIFIED;
        boolean studentVerified = student.isCollegeVerified();
        boolean eligibleForVerifiedBenefits = collegeVerified && studentVerified;

        String summary;
        if (!collegeVerified) {
            summary = "College registration status is " + college.getOnboardingStatus()
                    + ". Student campus benefits unlock once the institution is verified (independent of Swiggy serviceability: "
                    + college.getServiceabilityStatus() + ").";
        } else if (!studentVerified) {
            summary = "Your college is verified, but your individual Student ID awaits verification by your College Administrator.";
        } else {
            summary = "Verified student status active for " + college.getName()
                    + ". Eligible for configured campus discounts and reduced scheduled delivery charges.";
        }

        List<CampusBenefitOffer> allOffers = offerRepository.findAllByOrderByCreatedAtDesc();
        List<BenefitOfferView> available = new ArrayList<>();
        List<BenefitOfferView> ineligible = new ArrayList<>();
        List<BenefitOfferView> expired = new ArrayList<>();

        for (CampusBenefitOffer offer : allOffers) {
            // Do not leak another college's private promo offers to unrelated students
            if (offer.getScope() == CampusBenefitScope.COLLEGE_SPECIFIC
                    && offer.getTargetCollege() != null
                    && !offer.getTargetCollege().getId().equals(college.getId())) {
                continue;
            }

            int usedCount = (int) redemptionRepository.countByOfferIdAndStudentIdAndRedemptionStatus(
                    offer.getId(), student.getId(), BenefitRedemptionStatus.APPLIED);
            boolean isExpired = offer.getStatus() == CampusBenefitStatus.EXPIRED || today.isAfter(offer.getValidUntil());

            if (isExpired || offer.getStatus() == CampusBenefitStatus.SUSPENDED) {
                String reason = offer.getStatus() == CampusBenefitStatus.SUSPENDED
                        ? "Offer temporarily suspended"
                        : "Offer expired on " + offer.getValidUntil();
                expired.add(BenefitOfferView.from(offer, isExpired, usedCount, false, reason));
                continue;
            }

            String failureReason = checkStudentEligibilityReason(offer, student, college, today, usedCount);
            if (failureReason == null) {
                String note = offer.isRequiresCouponCode()
                        ? "Enter code " + offer.getOfferCode() + " at checkout"
                        : "Automatically applied on qualifying orders";
                available.add(BenefitOfferView.from(offer, false, usedCount, true, note));
            } else {
                ineligible.add(BenefitOfferView.from(offer, false, usedCount, false, failureReason));
            }
        }

        List<CampusBenefitRedemption> history = redemptionRepository
                .findAllByStudentIdOrderByCreatedAtDesc(student.getId());
        List<BenefitRedemptionView> historyViews = history.stream().map(BenefitRedemptionView::from).toList();

        BigDecimal totalFoodSavings = history.stream()
                .filter(r -> r.getRedemptionStatus() == BenefitRedemptionStatus.APPLIED)
                .map(CampusBenefitRedemption::getDiscountAppliedInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalDeliverySavings = history.stream()
                .filter(r -> r.getRedemptionStatus() == BenefitRedemptionStatus.APPLIED)
                .map(CampusBenefitRedemption::getDeliveryFeeSavedInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new StudentBenefitsWalletResponse(
                college.getId(),
                college.getName(),
                college.getOnboardingStatus(),
                college.getServiceabilityStatus(),
                studentVerified,
                eligibleForVerifiedBenefits,
                summary,
                totalFoodSavings,
                totalDeliverySavings,
                available,
                ineligible,
                expired,
                historyViews
        );
    }

    // -------------------------------------------------------------------------
    // Admin Management (Platform Admin & College-Scoped College Admin)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public AdminBenefitsOverviewResponse getPlatformAdminBenefitsOverview() {
        LocalDate today = LocalDate.now(clock.withZone(java.time.ZoneId.of("Asia/Kolkata")));
        List<CampusBenefitOffer> offers = offerRepository.findAllByOrderByCreatedAtDesc();
        List<CampusBenefitRedemption> redemptions = redemptionRepository.findAll();

        List<BenefitOfferView> views = offers.stream()
                .map(o -> BenefitOfferView.from(
                        o,
                        o.getStatus() == CampusBenefitStatus.EXPIRED || today.isAfter(o.getValidUntil()),
                        0,
                        true,
                        null))
                .toList();

        return buildAdminOverview(views, redemptions, null, null);
    }

    @Transactional
    public BenefitOfferView createPlatformBenefit(
            WolfyPrincipal principal, UpsertBenefitOfferRequest request, String ipAddress) {
        CampusBenefitScope scope = request.scope() != null ? request.scope() : CampusBenefitScope.PLATFORM_WIDE;
        College targetCollege = resolveAndValidateScopeCollege(scope, request.targetCollegeId());
        validateUpsertRequest(request);

        String code = normalizeOfferCode(request.offerCode());
        if (offerRepository.existsByOfferCodeIgnoreCase(code)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_OFFER_CODE",
                    "Offer code '" + code + "' already exists");
        }

        CampusBenefitOffer offer = new CampusBenefitOffer();
        applyOfferFields(offer, request, code, scope, targetCollege);
        offer.setCreatedByUserId(principal.userId());
        offer.setCreatedByRole(UserRole.PLATFORM_ADMIN.name());
        CampusBenefitOffer saved = offerRepository.save(offer);

        auditService.record(principal.userId(), "PLATFORM_BENEFIT_CREATED", principal.email(), ipAddress,
                "Code=" + saved.getOfferCode() + ", type=" + saved.getBenefitType() + ", scope=" + saved.getScope());
        return BenefitOfferView.from(saved, false, 0, true, null);
    }

    @Transactional
    public BenefitOfferView updatePlatformBenefitStatus(
            WolfyPrincipal principal, UUID offerId, UpdateBenefitStatusRequest request, String ipAddress) {
        CampusBenefitOffer offer = offerRepository.findWithCollegeById(offerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFFER_NOT_FOUND", "Benefit offer not found"));
        CampusBenefitStatus prev = offer.getStatus();
        offer.setStatus(request.status());
        CampusBenefitOffer saved = offerRepository.save(offer);

        auditService.record(principal.userId(), "PLATFORM_BENEFIT_STATUS_UPDATED", principal.email(), ipAddress,
                "Code=" + saved.getOfferCode() + ", " + prev + " -> " + saved.getStatus());
        return BenefitOfferView.from(saved, saved.getStatus() == CampusBenefitStatus.EXPIRED, 0, true, null);
    }

    @Transactional(readOnly = true)
    public AdminBenefitsOverviewResponse getCollegeAdminBenefitsOverview(
            WolfyPrincipal principal, UUID collegeId) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        LocalDate today = LocalDate.now(clock.withZone(operationsService.resolveCollegeZone(college)));

        List<CampusBenefitOffer> collegeOffers = offerRepository
                .findAllByTargetCollegeIdOrderByCreatedAtDesc(college.getId());
        List<CampusBenefitRedemption> collegeRedemptions = redemptionRepository
                .findAllByCollegeIdOrderByCreatedAtDesc(college.getId());

        List<User> students = userRepository.findAllByCollegeIdAndRoleOrderByCreatedAtDesc(
                college.getId(), UserRole.STUDENT);
        long verifiedCount = students.stream().filter(User::isCollegeVerified).count();

        List<BenefitOfferView> views = collegeOffers.stream()
                .map(o -> BenefitOfferView.from(
                        o,
                        o.getStatus() == CampusBenefitStatus.EXPIRED || today.isAfter(o.getValidUntil()),
                        0,
                        true,
                        null))
                .toList();

        return buildAdminOverview(views, collegeRedemptions, verifiedCount, (long) students.size());
    }

    @Transactional
    public BenefitOfferView createCollegeBenefit(
            WolfyPrincipal principal, UUID collegeId, UpsertBenefitOfferRequest request, String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        validateUpsertRequest(request);

        String code = normalizeOfferCode(request.offerCode());
        if (offerRepository.existsByOfferCodeIgnoreCase(code)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_OFFER_CODE",
                    "Offer code '" + code + "' already exists");
        }

        CampusBenefitOffer offer = new CampusBenefitOffer();
        applyOfferFields(offer, request, code, CampusBenefitScope.COLLEGE_SPECIFIC, college);
        offer.setCreatedByUserId(principal.userId());
        offer.setCreatedByRole(UserRole.COLLEGE_ADMIN.name());
        CampusBenefitOffer saved = offerRepository.save(offer);

        auditService.record(principal.userId(), "COLLEGE_BENEFIT_CREATED", principal.email(), ipAddress,
                "College=" + college.getId() + ", code=" + saved.getOfferCode());
        return BenefitOfferView.from(saved, false, 0, true, null);
    }

    @Transactional
    public BenefitOfferView updateCollegeBenefitStatus(
            WolfyPrincipal principal, UUID collegeId, UUID offerId, UpdateBenefitStatusRequest request, String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        CampusBenefitOffer offer = offerRepository.findWithCollegeById(offerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFFER_NOT_FOUND", "Benefit offer not found"));
        if (offer.getScope() != CampusBenefitScope.COLLEGE_SPECIFIC
                || offer.getTargetCollege() == null
                || !offer.getTargetCollege().getId().equals(college.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only manage offers belonging to their own college");
        }

        CampusBenefitStatus prev = offer.getStatus();
        offer.setStatus(request.status());
        CampusBenefitOffer saved = offerRepository.save(offer);
        auditService.record(principal.userId(), "COLLEGE_BENEFIT_STATUS_UPDATED", principal.email(), ipAddress,
                "College=" + college.getId() + ", code=" + saved.getOfferCode() + ", " + prev + " -> " + saved.getStatus());
        return BenefitOfferView.from(saved, saved.getStatus() == CampusBenefitStatus.EXPIRED, 0, true, null);
    }

    // -------------------------------------------------------------------------
    // Internal Validation & Math
    // -------------------------------------------------------------------------

    private void validateOfferStrictForStudent(
            CampusBenefitOffer offer,
            User student,
            College college,
            CampusSlotType slotType,
            BigDecimal itemSubtotal,
            LocalDate today) {
        if (offer.getStatus() == CampusBenefitStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFFER_SUSPENDED",
                    "Offer '" + offer.getOfferCode() + "' is currently suspended");
        }
        if (offer.getStatus() == CampusBenefitStatus.EXPIRED || today.isAfter(offer.getValidUntil())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFFER_EXPIRED",
                    "Offer '" + offer.getOfferCode() + "' has expired");
        }
        if (today.isBefore(offer.getValidFrom())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFFER_NOT_YET_ACTIVE",
                    "Offer '" + offer.getOfferCode() + "' becomes active on " + offer.getValidFrom());
        }
        if (offer.getScope() == CampusBenefitScope.COLLEGE_SPECIFIC
                && (offer.getTargetCollege() == null || !offer.getTargetCollege().getId().equals(college.getId()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "OFFER_COLLEGE_MISMATCH",
                    "Offer '" + offer.getOfferCode() + "' is restricted to another college");
        }
        if (offer.isRequiresCollegeVerified()
                && (!student.isCollegeVerified() || college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "COLLEGE_VERIFICATION_REQUIRED",
                    "Offer '" + offer.getOfferCode() + "' is restricted to college-verified students at verified campuses");
        }
        if (offer.getApplicableSlotType() != null && offer.getApplicableSlotType() != slotType) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFFER_SLOT_TYPE_MISMATCH",
                    "Offer '" + offer.getOfferCode() + "' applies only to " + offer.getApplicableSlotType());
        }
        if (offer.getMinOrderSubtotalInr() != null
                && itemSubtotal.compareTo(offer.getMinOrderSubtotalInr()) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFFER_MIN_SUBTOTAL_NOT_MET",
                    "Offer '" + offer.getOfferCode() + "' requires an item subtotal of at least ₹"
                            + offer.getMinOrderSubtotalInr());
        }
        if (offer.getTotalUsageLimit() != null && offer.getCurrentUsageCount() >= offer.getTotalUsageLimit()) {
            throw new ApiException(HttpStatus.CONFLICT, "OFFER_USAGE_LIMIT_REACHED",
                    "Offer '" + offer.getOfferCode() + "' has reached its total redemption limit");
        }
        if (offer.getPerStudentUsageLimit() != null) {
            long used = redemptionRepository.countByOfferIdAndStudentIdAndRedemptionStatus(
                    offer.getId(), student.getId(), BenefitRedemptionStatus.APPLIED);
            if (used >= offer.getPerStudentUsageLimit()) {
                throw new ApiException(HttpStatus.CONFLICT, "OFFER_PER_STUDENT_LIMIT_REACHED",
                        "You have reached your maximum redemptions for offer '" + offer.getOfferCode() + "'");
            }
        }
    }

    private boolean isOfferEligibleQuietly(
            CampusBenefitOffer offer,
            User student,
            College college,
            CampusSlotType slotType,
            BigDecimal itemSubtotal,
            LocalDate today) {
        if (offer.getStatus() != CampusBenefitStatus.ACTIVE
                || today.isBefore(offer.getValidFrom())
                || today.isAfter(offer.getValidUntil())) {
            return false;
        }
        if (offer.getScope() == CampusBenefitScope.COLLEGE_SPECIFIC
                && (offer.getTargetCollege() == null || !offer.getTargetCollege().getId().equals(college.getId()))) {
            return false;
        }
        if (offer.isRequiresCollegeVerified()
                && (!student.isCollegeVerified() || college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED)) {
            return false;
        }
        if (offer.getApplicableSlotType() != null && offer.getApplicableSlotType() != slotType) {
            return false;
        }
        if (offer.getMinOrderSubtotalInr() != null && itemSubtotal.compareTo(offer.getMinOrderSubtotalInr()) < 0) {
            return false;
        }
        if (offer.getTotalUsageLimit() != null && offer.getCurrentUsageCount() >= offer.getTotalUsageLimit()) {
            return false;
        }
        if (offer.getPerStudentUsageLimit() != null) {
            long used = redemptionRepository.countByOfferIdAndStudentIdAndRedemptionStatus(
                    offer.getId(), student.getId(), BenefitRedemptionStatus.APPLIED);
            if (used >= offer.getPerStudentUsageLimit()) {
                return false;
            }
        }
        return true;
    }

    private String checkStudentEligibilityReason(
            CampusBenefitOffer offer, User student, College college, LocalDate today, int usedCount) {
        if (today.isBefore(offer.getValidFrom())) {
            return "Starts on " + offer.getValidFrom();
        }
        if (offer.isRequiresCollegeVerified() && college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {
            return "Requires verified college registration (" + college.getOnboardingStatus() + ")";
        }
        if (offer.isRequiresCollegeVerified() && !student.isCollegeVerified()) {
            return "Requires student college ID verification by your College Admin";
        }
        if (offer.getTotalUsageLimit() != null && offer.getCurrentUsageCount() >= offer.getTotalUsageLimit()) {
            return "Total campaign redemption limit reached";
        }
        if (offer.getPerStudentUsageLimit() != null && usedCount >= offer.getPerStudentUsageLimit()) {
            return "You already used this benefit (" + usedCount + "/" + offer.getPerStudentUsageLimit() + ")";
        }
        return null;
    }

    private EvaluatedPromoResult computeDiscountForOffer(
            CampusBenefitOffer offer,
            BigDecimal remainingFoodAmount,
            BigDecimal currentDeliveryFee) {
        BigDecimal foodDiscount = BigDecimal.ZERO;
        BigDecimal newDeliveryFee = currentDeliveryFee;
        BigDecimal deliverySaved = BigDecimal.ZERO;

        switch (offer.getBenefitType()) {
            case PERCENTAGE_FOOD_DISCOUNT, CAMPAIGN_PROMO -> {
                if (offer.getDiscountPercentage() != null && remainingFoodAmount.compareTo(BigDecimal.ZERO) > 0) {
                    BigDecimal pctDiscount = remainingFoodAmount
                            .multiply(offer.getDiscountPercentage())
                            .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
                    if (offer.getMaxDiscountInr() != null) {
                        pctDiscount = pctDiscount.min(offer.getMaxDiscountInr());
                    }
                    foodDiscount = pctDiscount.min(remainingFoodAmount);
                } else if (offer.getFixedDiscountInr() != null && remainingFoodAmount.compareTo(BigDecimal.ZERO) > 0) {
                    foodDiscount = offer.getFixedDiscountInr().min(remainingFoodAmount);
                }
                if (offer.getReducedDeliveryFeeInr() != null
                        && offer.getReducedDeliveryFeeInr().compareTo(currentDeliveryFee) < 0) {
                    newDeliveryFee = offer.getReducedDeliveryFeeInr();
                    deliverySaved = currentDeliveryFee.subtract(newDeliveryFee);
                }
            }
            case FIXED_VALUE_DISCOUNT -> {
                if (offer.getFixedDiscountInr() != null && remainingFoodAmount.compareTo(BigDecimal.ZERO) > 0) {
                    foodDiscount = offer.getFixedDiscountInr().min(remainingFoodAmount);
                }
            }
            case DELIVERY_FEE_REDUCTION -> {
                if (offer.getReducedDeliveryFeeInr() != null
                        && offer.getReducedDeliveryFeeInr().compareTo(currentDeliveryFee) < 0) {
                    newDeliveryFee = offer.getReducedDeliveryFeeInr();
                    deliverySaved = currentDeliveryFee.subtract(newDeliveryFee);
                }
            }
        }

        String summary = String.format("Offer %s (%s): food -₹%s, delivery saved ₹%s",
                offer.getOfferCode(),
                offer.getTitle(),
                foodDiscount.setScale(2, RoundingMode.HALF_UP),
                deliverySaved.setScale(2, RoundingMode.HALF_UP));

        return new EvaluatedPromoResult(
                offer,
                foodDiscount.setScale(2, RoundingMode.HALF_UP),
                newDeliveryFee.setScale(2, RoundingMode.HALF_UP),
                deliverySaved.setScale(2, RoundingMode.HALF_UP),
                summary
        );
    }

    private AdminBenefitsOverviewResponse buildAdminOverview(
            List<BenefitOfferView> offers,
            List<CampusBenefitRedemption> redemptions,
            Long verifiedStudentsCount,
            Long totalStudentsCount) {
        long activeCount = offers.stream().filter(o -> o.status() == CampusBenefitStatus.ACTIVE && !o.expiredByDate()).count();
        long activeRedemptions = redemptions.stream()
                .filter(r -> r.getRedemptionStatus() == BenefitRedemptionStatus.APPLIED)
                .count();
        BigDecimal totalFoodDiscount = redemptions.stream()
                .filter(r -> r.getRedemptionStatus() == BenefitRedemptionStatus.APPLIED)
                .map(CampusBenefitRedemption::getDiscountAppliedInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalDeliverySaved = redemptions.stream()
                .filter(r -> r.getRedemptionStatus() == BenefitRedemptionStatus.APPLIED)
                .map(CampusBenefitRedemption::getDeliveryFeeSavedInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<BenefitRedemptionView> recentViews = redemptions.stream()
                .limit(25)
                .map(BenefitRedemptionView::from)
                .toList();

        return new AdminBenefitsOverviewResponse(
                offers.size(),
                activeCount,
                activeRedemptions,
                totalFoodDiscount,
                totalDeliverySaved,
                verifiedStudentsCount,
                totalStudentsCount,
                offers,
                recentViews
        );
    }

    private void validateUpsertRequest(UpsertBenefitOfferRequest req) {
        if (req.validUntil().isBefore(req.validFrom())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BENEFIT_DATES",
                    "validUntil cannot be earlier than validFrom");
        }
        if (req.benefitType() == CampusBenefitType.PERCENTAGE_FOOD_DISCOUNT
                && (req.discountPercentage() == null || req.discountPercentage().compareTo(BigDecimal.ZERO) <= 0)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DISCOUNT_PERCENTAGE_REQUIRED",
                    "Provide discountPercentage > 0 for percentage food discounts");
        }
        if (req.benefitType() == CampusBenefitType.FIXED_VALUE_DISCOUNT
                && (req.fixedDiscountInr() == null || req.fixedDiscountInr().compareTo(BigDecimal.ZERO) <= 0)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FIXED_DISCOUNT_REQUIRED",
                    "Provide fixedDiscountInr > 0 for fixed-value discounts");
        }
        if (req.benefitType() == CampusBenefitType.DELIVERY_FEE_REDUCTION && req.reducedDeliveryFeeInr() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REDUCED_FEE_REQUIRED",
                    "Provide reducedDeliveryFeeInr for delivery-fee reduction offers");
        }
    }

    private College resolveAndValidateScopeCollege(CampusBenefitScope scope, UUID targetCollegeId) {
        if (scope == CampusBenefitScope.PLATFORM_WIDE) {
            if (targetCollegeId != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCOPE_COLLEGE",
                        "targetCollegeId must be omitted for PLATFORM_WIDE benefits");
            }
            return null;
        }
        if (targetCollegeId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TARGET_COLLEGE_REQUIRED",
                    "targetCollegeId is required for COLLEGE_SPECIFIC benefits");
        }
        return collegeRepository.findById(targetCollegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "Target college not found"));
    }

    private College enforceCollegeAdminScope(WolfyPrincipal principal, UUID targetCollegeId) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_COLLEGE_ASSIGNED",
                    "No college is assigned to this administrator account");
        }
        if (targetCollegeId != null && !principal.collegeId().equals(targetCollegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only manage offers for their assigned college");
        }
        return collegeRepository.findById(principal.collegeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
    }

    private void applyOfferFields(
            CampusBenefitOffer offer,
            UpsertBenefitOfferRequest req,
            String code,
            CampusBenefitScope scope,
            College targetCollege) {
        offer.setOfferCode(code);
        offer.setTitle(req.title().trim());
        offer.setDescription(req.description() != null && !req.description().isBlank() ? req.description().trim() : null);
        offer.setBenefitType(req.benefitType());
        offer.setScope(scope);
        offer.setTargetCollege(targetCollege);
        offer.setApplicableSlotType(req.applicableSlotType());
        offer.setRequiresCollegeVerified(req.requiresCollegeVerified() == null || Boolean.TRUE.equals(req.requiresCollegeVerified()));
        offer.setRequiresCouponCode(Boolean.TRUE.equals(req.requiresCouponCode()));
        offer.setDiscountPercentage(req.discountPercentage());
        offer.setMaxDiscountInr(req.maxDiscountInr());
        offer.setFixedDiscountInr(req.fixedDiscountInr());
        offer.setReducedDeliveryFeeInr(req.reducedDeliveryFeeInr());
        offer.setMinOrderSubtotalInr(req.minOrderSubtotalInr());
        offer.setValidFrom(req.validFrom());
        offer.setValidUntil(req.validUntil());
        offer.setTotalUsageLimit(req.totalUsageLimit());
        offer.setPerStudentUsageLimit(req.perStudentUsageLimit());
        offer.setStatus(CampusBenefitStatus.ACTIVE);
    }

    private String normalizeOfferCode(String code) {
        return code.trim().toUpperCase().replaceAll("\\s+", "");
    }
}

package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusCartQuoteRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusCartQuoteResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodItemSpec;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CollegeOrderingOverviewResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.DeliverySlotView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.OffSlotDemandProgress;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PickupPointView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PlaceCampusOrderRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PlatformOrderingConfigView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuotedLineItemView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SlotDemandMetricView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SlotInterestView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.StudentOrderingContextResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SubmitSlotInterestRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpdateCampusOrderStatusRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpdatePlatformOrderingConfigRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertDeliverySlotRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertPickupPointRequest;
import com.wolfy.backend.config.SwiggyMcpProperties;
import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusFoodProviderMode;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderItem;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusPickupPoint;
import com.wolfy.backend.domain.CampusSlotInterest;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.PlatformOrderingConfig;
import com.wolfy.backend.domain.SwiggyConnectionStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.provider.CampusFoodProviderAdapter;
import com.wolfy.backend.provider.CampusFoodProviderRegistry;
import com.wolfy.backend.repository.CampusDeliverySlotRepository;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CampusPickupPointRepository;
import com.wolfy.backend.repository.CampusSlotInterestRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.PlatformOrderingConfigRepository;
import com.wolfy.backend.repository.SwiggyUserConnectionRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Core Wolfy campus-first food ordering service.
 * Enforces recurring campus delivery slots without minimums/thresholds, separates flexible off-slot demand tracking,
 * validates verified college student benefits server-side, and isolates college admin scopes.
 */
@Service
public class CampusOrderingService {

    private static final String DEFAULT_CONFIG_KEY = "DEFAULT";
    private static final ZoneId INDIA_ZONE = ZoneId.of("Asia/Kolkata");
    private static final EnumSet<CampusOrderStatus> CANCELLED_ONLY = EnumSet.of(CampusOrderStatus.CANCELLED);

    private final PlatformOrderingConfigRepository configRepository;
    private final CampusPickupPointRepository pickupPointRepository;
    private final CampusDeliverySlotRepository slotRepository;
    private final CampusSlotInterestRepository interestRepository;
    private final CampusOrderRepository orderRepository;
    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final SwiggyUserConnectionRepository swiggyConnectionRepository;
    private final CampusFoodProviderRegistry providerRegistry;
    private final SwiggyMcpProperties swiggyProperties;
    private final AuthAuditService auditService;
    private final CampusDeliveryOperationsService operationsService;
    private final OccurrencePersistenceHelper persistenceHelper;
    private final TransactionTemplate transactionTemplate;
    private final CampusBenefitsService benefitsService;
    private final CampusNotificationService notificationService;

    public CampusOrderingService(
            PlatformOrderingConfigRepository configRepository,
            CampusPickupPointRepository pickupPointRepository,
            CampusDeliverySlotRepository slotRepository,
            CampusSlotInterestRepository interestRepository,
            CampusOrderRepository orderRepository,
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            SwiggyUserConnectionRepository swiggyConnectionRepository,
            CampusFoodProviderRegistry providerRegistry,
            SwiggyMcpProperties swiggyProperties,
            AuthAuditService auditService,
            CampusDeliveryOperationsService operationsService,
            OccurrencePersistenceHelper persistenceHelper,
            PlatformTransactionManager transactionManager,
            CampusBenefitsService benefitsService,
            CampusNotificationService notificationService) {
        this.configRepository = configRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.slotRepository = slotRepository;
        this.interestRepository = interestRepository;
        this.orderRepository = orderRepository;
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.swiggyConnectionRepository = swiggyConnectionRepository;
        this.providerRegistry = providerRegistry;
        this.swiggyProperties = swiggyProperties;
        this.auditService = auditService;
        this.operationsService = operationsService;
        this.persistenceHelper = persistenceHelper;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.benefitsService = benefitsService;
        this.notificationService = notificationService;
    }

    // -------------------------------------------------------------------------
    // Student Context & Discovery
    // -------------------------------------------------------------------------

    @Transactional
    public StudentOrderingContextResponse getStudentContext(WolfyPrincipal principal) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        ensureCollegeDefaults(college, config);
        operationsService.generateUpcomingOccurrences(college, 7);

        LocalDate today = LocalDate.now(operationsService.resolveCollegeZone(college));
        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());

        List<PickupPointView> pickupPoints = pickupPointRepository
                .findAllByCollegeIdAndActiveTrueOrderByDefaultPointDescNameAsc(college.getId())
                .stream()
                .map(this::toPickupView)
                .toList();

        List<CampusDeliverySlot> slots = slotRepository
                .findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(college.getId());
        List<DeliverySlotView> slotViews = slots.stream()
                .map(slot -> toSlotView(slot, college.getId(), today))
                .toList();

        boolean eligibleForBenefits = isEligibleForVerifiedBenefit(student, college);
        String benefitMsg = buildBenefitEligibilityMessage(student, college);

        boolean swiggyConnected = swiggyConnectionRepository.findByUserId(student.getId())
                .map(c -> c.getConnectionStatus() == SwiggyConnectionStatus.CONNECTED)
                .orElse(false);

        return new StudentOrderingContextResponse(
                college.getId(),
                college.getName(),
                college.getCampusCode(),
                college.getOnboardingStatus(),
                college.getServiceabilityStatus(),
                student.isCollegeVerified(),
                eligibleForBenefits,
                benefitMsg,
                adapter.providerMode(),
                adapter.isMockProvider(),
                adapter.providerDisclaimer(),
                swiggyConnected,
                pickupPoints,
                slotViews,
                buildOffSlotDemandProgress(college.getId(), slots, config, today)
        );
    }

    @Transactional(readOnly = true)
    public List<CampusFoodVendorView> listVendorsForStudent(
            WolfyPrincipal principal, String query, String category) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());
        return adapter.listVendors(college, query, category);
    }

    @Transactional(readOnly = true)
    public CampusVendorMenuView getVendorMenuForStudent(WolfyPrincipal principal, String vendorId) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());
        return adapter.getVendorMenu(college, vendorId);
    }

    // -------------------------------------------------------------------------
    // Cart Quote & Order Placement (Server-Side Pricing & Benefit Enforcement)
    // -------------------------------------------------------------------------

    @Transactional
    public CampusCartQuoteResponse quoteCart(WolfyPrincipal principal, CampusCartQuoteRequest request) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        ensureCollegeDefaults(college, config);

        LocalDate targetDate = normalizeTargetDate(request.targetDeliveryDate(), college);
        CampusDeliverySlot slot = slotRepository.findByIdAndCollegeId(request.slotId(), college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Selected delivery slot does not belong to your college"));
        operationsService.resolveAndValidateOccurrenceForOrdering(college, slot, targetDate);

        CampusPickupPoint pickupPoint = pickupPointRepository.findByIdAndCollegeId(request.pickupPointId(), college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Selected pickup point does not belong to your college"));
        if (!pickupPoint.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PICKUP_POINT_INACTIVE", "Selected campus pickup point is inactive");
        }

        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());
        CampusVendorMenuView vendorMenu = adapter.getVendorMenu(college, request.vendorId());

        Map<String, QuoteLineItemRequest> consolidated = consolidateItems(request.items());
        List<QuotedLineItemView> quotedLines = new ArrayList<>();
        List<String> unavailableItems = new ArrayList<>();
        BigDecimal itemSubtotal = BigDecimal.ZERO;

        for (QuoteLineItemRequest lineReq : consolidated.values()) {
            CampusFoodItemSpec spec = adapter.findCatalogItem(college, request.vendorId(), lineReq.itemId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MENU_ITEM",
                            "Menu item '" + lineReq.itemId() + "' was not found for this vendor"));

            BigDecimal lineTotal = spec.priceInr().multiply(BigDecimal.valueOf(lineReq.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            if (!spec.inStock()) {
                unavailableItems.add(spec.name());
            } else {
                itemSubtotal = itemSubtotal.add(lineTotal);
            }
            quotedLines.add(new QuotedLineItemView(
                    spec.id(),
                    spec.name(),
                    spec.category(),
                    spec.veg(),
                    spec.inStock(),
                    lineReq.quantity(),
                    spec.priceInr(),
                    lineTotal
            ));
        }

        boolean eligibleForBenefits = isEligibleForVerifiedBenefit(student, college);
        BigDecimal baseSlotDeliveryFee = eligibleForBenefits
                ? slot.getVerifiedStudentDeliveryFeeInr()
                : slot.getBaseDeliveryFeeInr();
        BigDecimal baseSlotDiscount = BigDecimal.ZERO;
        String benefitSummary;

        if (eligibleForBenefits) {
            if (slot.getVerifiedStudentDiscountPct().compareTo(BigDecimal.ZERO) > 0
                    && itemSubtotal.compareTo(BigDecimal.ZERO) > 0) {
                baseSlotDiscount = itemSubtotal
                        .multiply(slot.getVerifiedStudentDiscountPct())
                        .divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
            }
            benefitSummary = String.format(
                    "Verified college benefit applied: %s%% student discount + campus delivery fee ₹%s",
                    slot.getVerifiedStudentDiscountPct().stripTrailingZeros().toPlainString(),
                    baseSlotDeliveryFee.toPlainString());
        } else {
            benefitSummary = buildBenefitEligibilityMessage(student, college);
        }

        CampusBenefitsService.EvaluatedPromoResult promoEval = benefitsService.evaluateForCheckout(
                student,
                college,
                slot.getSlotType(),
                itemSubtotal,
                baseSlotDiscount,
                baseSlotDeliveryFee,
                request.couponCode());

        BigDecimal deliveryFee = promoEval.adjustedDeliveryFeeInr().max(BigDecimal.ZERO);
        BigDecimal totalFoodDiscount = baseSlotDiscount
                .add(promoEval.promoFoodDiscountInr())
                .min(itemSubtotal)
                .setScale(2, RoundingMode.HALF_UP);
        if (promoEval.offer() != null && promoEval.description() != null) {
            benefitSummary = eligibleForBenefits
                    ? benefitSummary + " | " + promoEval.description()
                    : promoEval.description();
        }

        BigDecimal totalPayable = itemSubtotal.subtract(totalFoodDiscount).add(deliveryFee)
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        boolean thresholdApplicable = slot.getSlotType() == CampusSlotType.FLEXIBLE_OFF_SLOT;
        BigDecimal offSlotThreshold = thresholdApplicable ? slot.getOffSlotThresholdInr() : null;
        BigDecimal projectedOffSlotDemand = null;
        boolean offSlotThresholdMet = false;

        if (thresholdApplicable) {
            // Authoritative individual order rule: food order value (after food discounts, strictly excluding
            // delivery charges and taxes) must be STRICTLY above offSlotThreshold (₹2,000).
            BigDecimal individualEligibleOrderValue = itemSubtotal.subtract(totalFoodDiscount)
                    .max(BigDecimal.ZERO)
                    .setScale(2, RoundingMode.HALF_UP);
            projectedOffSlotDemand = individualEligibleOrderValue;
            offSlotThresholdMet = offSlotThreshold == null
                    || individualEligibleOrderValue.compareTo(offSlotThreshold) > 0;
        }

        boolean validForOrder = unavailableItems.isEmpty()
                && !quotedLines.isEmpty()
                && (!thresholdApplicable || offSlotThresholdMet);

        return new CampusCartQuoteResponse(
                validForOrder,
                unavailableItems,
                slot.getId(),
                slot.getSlotName(),
                slot.getSlotType(),
                pickupPoint.getId(),
                pickupPoint.getName(),
                targetDate,
                vendorMenu.vendor().id(),
                vendorMenu.vendor().name(),
                adapter.providerMode().name(),
                adapter.isMockProvider(),
                itemSubtotal.setScale(2, RoundingMode.HALF_UP),
                deliveryFee.setScale(2, RoundingMode.HALF_UP),
                totalFoodDiscount,
                promoEval.promoFoodDiscountInr().setScale(2, RoundingMode.HALF_UP),
                promoEval.deliveryFeeSavedInr().setScale(2, RoundingMode.HALF_UP),
                promoEval.offer() != null ? promoEval.offer().getId() : null,
                promoEval.offer() != null ? promoEval.offer().getOfferCode() : null,
                promoEval.offer() != null ? promoEval.offer().getTitle() : null,
                totalPayable,
                eligibleForBenefits,
                benefitSummary,
                thresholdApplicable,
                offSlotThreshold,
                projectedOffSlotDemand,
                offSlotThresholdMet,
                quotedLines
        );
    }

    @Transactional
    public CampusOrderView placeCampusOrder(WolfyPrincipal principal, PlaceCampusOrderRequest request) {
        if (!Boolean.TRUE.equals(request.userConfirmed())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_CONFIRMATION_REQUIRED",
                    "Explicit user confirmation is required before placing a Wolfy campus order");
        }

        CampusCartQuoteResponse quote = quoteCart(
                principal,
                new CampusCartQuoteRequest(
                        request.slotId(),
                        request.pickupPointId(),
                        request.vendorId(),
                        request.targetDeliveryDate(),
                        request.couponCode(),
                        request.items()
                ));

        if (!quote.unavailableItems().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNAVAILABLE_MENU_ITEMS",
                    "Cannot place order because one or more items are out of stock: "
                            + String.join(", ", quote.unavailableItems()));
        }
        if (quote.orderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT
                && quote.offSlotThresholdInr() != null
                && !quote.offSlotThresholdMet()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFF_SLOT_MINIMUM_NOT_MET",
                    "Flexible Off-Slot delivery is available only for individual food orders strictly above ₹"
                            + quote.offSlotThresholdInr().stripTrailingZeros().toPlainString()
                            + ". Regular scheduled campus delivery has no minimum order value.");
        }
        if (!quote.validForOrder()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORDER_QUOTE",
                    "Order quote is not eligible for placement");
        }

        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        CampusDeliverySlot slot = slotRepository.findByIdAndCollegeId(quote.slotId(), college.getId()).orElseThrow();
        CampusPickupPoint pickupPoint = pickupPointRepository.findByIdAndCollegeId(quote.pickupPointId(), college.getId())
                .orElseThrow();
        CampusSlotOccurrence occurrence = operationsService.resolveAndValidateOccurrenceForOrdering(
                college, slot, quote.targetDeliveryDate());

        CampusOrder order = new CampusOrder();
        order.setOrderNumber(generateOrderNumber());
        order.setStudent(student);
        order.setCollege(college);
        order.setSlot(slot);
        order.setPickupPoint(pickupPoint);
        order.setOccurrence(occurrence);
        order.setOrderMode(slot.getSlotType());
        order.setTargetDeliveryDate(quote.targetDeliveryDate());
        order.setVendorId(quote.vendorId());
        order.setVendorName(quote.vendorName());
        order.setProviderSource(quote.providerSource());
        order.setMockOrder(quote.mockData());
        order.setStatus(CampusOrderStatus.PLACED);
        order.setItemSubtotalInr(quote.itemSubtotalInr());
        order.setDeliveryFeeInr(quote.deliveryFeeInr());
        order.setBenefitDiscountInr(quote.benefitDiscountInr());
        order.setPromoDiscountInr(quote.promoDiscountInr());
        order.setDeliveryFeeSavedInr(quote.deliveryFeeSavedInr());
        order.setAppliedOfferId(quote.appliedOfferId());
        order.setAppliedOfferCode(quote.appliedOfferCode());
        order.setTotalPayableInr(quote.totalPayableInr());
        order.setVerifiedBenefitApplied(quote.verifiedBenefitApplied() || quote.appliedOfferId() != null);
        order.setBenefitSummary(quote.benefitSummary() != null && quote.benefitSummary().length() > 255
                ? quote.benefitSummary().substring(0, 255)
                : quote.benefitSummary());
        if (slot.getSlotType() == CampusSlotType.FLEXIBLE_OFF_SLOT) {
            order.setOffSlotThresholdInr(quote.offSlotThresholdInr());
            order.setOffSlotCombinedDemandInr(quote.projectedOffSlotDemandInr());
        } else {
            order.setOffSlotThresholdInr(null);
            order.setOffSlotCombinedDemandInr(null);
        }
        order.setNote(request.note() != null && !request.note().isBlank() ? request.note().trim() : null);

        for (QuotedLineItemView line : quote.items()) {
            CampusOrderItem item = new CampusOrderItem();
            item.setItemId(line.itemId());
            item.setItemName(line.itemName());
            item.setCategory(line.category());
            item.setVeg(line.veg());
            item.setQuantity(line.quantity());
            item.setUnitPriceInr(line.unitPriceInr());
            item.setLineTotalInr(line.lineTotalInr());
            order.addItem(item);
        }

        CampusOrder saved = orderRepository.save(order);
        if (quote.appliedOfferId() != null) {
            CampusBenefitsService.EvaluatedPromoResult promoToRecord = benefitsService.evaluateForCheckout(
                    student,
                    college,
                    slot.getSlotType(),
                    quote.itemSubtotalInr(),
                    quote.benefitDiscountInr().subtract(quote.promoDiscountInr()).max(BigDecimal.ZERO),
                    quote.deliveryFeeInr().add(quote.deliveryFeeSavedInr()),
                    quote.appliedOfferCode());
            benefitsService.recordRedemptionForOrder(promoToRecord.offer(), student, college, saved, promoToRecord);
        }
        operationsService.recordOrderHistory(
                saved,
                student.getId(),
                student.getEmail(),
                student.getRole().name(),
                null,
                CampusOrderStatus.PLACED,
                "Order placed",
                "Scheduled for " + slot.getSlotName() + " on " + quote.targetDeliveryDate());
        notificationService.notifyOrderLifecycle(saved, NotificationCategory.ORDER_PLACED, "INITIAL", null);
        return CampusOrderView.from(saved);
    }

    @Transactional(readOnly = true)
    public List<CampusOrderView> getStudentOrders(WolfyPrincipal principal) {
        return orderRepository.findAllByStudentIdOrderByCreatedAtDesc(principal.userId())
                .stream()
                .map(CampusOrderView::from)
                .toList();
    }

    @Transactional
    public CampusOrderView cancelStudentOrder(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Campus order was not found"));
        if (!order.getStudent().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Students can only cancel their own orders");
        }
        if (order.getStatus() != CampusOrderStatus.PLACED && order.getStatus() != CampusOrderStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_NOT_CANCELLABLE",
                    "Orders in status " + order.getStatus() + " can no longer be cancelled");
        }
        CampusOrderStatus prevStatus = order.getStatus();
        order.setStatus(CampusOrderStatus.CANCELLED);
        CampusOrder saved = orderRepository.save(order);
        benefitsService.reverseRedemptionForCancelledOrder(saved.getId());
        operationsService.recordOrderHistory(
                saved,
                principal.userId(),
                principal.email(),
                principal.role().name(),
                prevStatus,
                CampusOrderStatus.CANCELLED,
                "Cancelled",
                "Cancelled by student");
        notificationService.notifyOrderLifecycle(saved, NotificationCategory.ORDER_CANCELLED, "CANCEL", "Cancelled by student");
        return CampusOrderView.from(saved);
    }

    // -------------------------------------------------------------------------
    // Student Demand Planning Interest (Planning Analytics Only)
    // -------------------------------------------------------------------------

    @Transactional
    public SlotInterestView submitSlotInterest(WolfyPrincipal principal, SubmitSlotInterestRequest request) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireUserCollege(student);
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        ensureCollegeDefaults(college, config);

        CampusDeliverySlot slot = slotRepository.findByIdAndCollegeId(request.slotId(), college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Selected slot does not belong to your college"));
        LocalDate targetDate = normalizeTargetDate(request.targetDate(), college);

        CampusSlotInterest interest = interestRepository
                .findByStudentIdAndSlotIdAndTargetDate(student.getId(), slot.getId(), targetDate)
                .orElseGet(CampusSlotInterest::new);

        interest.setCollege(college);
        interest.setSlot(slot);
        interest.setStudent(student);
        interest.setTargetDate(targetDate);
        interest.setPreferredCategory(
                request.preferredCategory() != null && !request.preferredCategory().isBlank()
                        ? request.preferredCategory().trim()
                        : null);
        interest.setNote(
                request.note() != null && !request.note().isBlank()
                        ? request.note().trim()
                        : null);

        CampusSlotInterest saved = interestRepository.save(interest);
        return new SlotInterestView(
                saved.getId(),
                slot.getId(),
                slot.getSlotName(),
                slot.getSlotType(),
                saved.getTargetDate(),
                saved.getPreferredCategory(),
                saved.getNote(),
                saved.getCreatedAt()
        );
    }

    @Transactional(readOnly = true)
    public List<SlotInterestView> getMyInterests(WolfyPrincipal principal) {
        return interestRepository.findAllByStudentIdOrderByTargetDateDescCreatedAtDesc(principal.userId())
                .stream()
                .map(i -> new SlotInterestView(
                        i.getId(),
                        i.getSlot().getId(),
                        i.getSlot().getSlotName(),
                        i.getSlot().getSlotType(),
                        i.getTargetDate(),
                        i.getPreferredCategory(),
                        i.getNote(),
                        i.getCreatedAt()))
                .toList();
    }

    // -------------------------------------------------------------------------
    // College Administrator Management (Scoped Strictly to Assigned College)
    // -------------------------------------------------------------------------

    @Transactional
    public CollegeOrderingOverviewResponse getCollegeOrderingOverview(
            WolfyPrincipal principal, UUID targetCollegeId) {
        UUID assignedCollegeId = enforceCollegeAdminScope(principal, targetCollegeId);
        College college = collegeRepository.findById(assignedCollegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        ensureCollegeDefaults(college, config);
        operationsService.generateUpcomingOccurrences(college, 7);

        LocalDate today = LocalDate.now(operationsService.resolveCollegeZone(college));
        List<PickupPointView> pickupPoints = pickupPointRepository
                .findAllByCollegeIdOrderByDefaultPointDescNameAsc(assignedCollegeId)
                .stream()
                .map(this::toPickupView)
                .toList();
        List<CampusDeliverySlot> slots = slotRepository
                .findAllByCollegeIdOrderBySlotTypeAscStartTimeAsc(assignedCollegeId);
        List<DeliverySlotView> slotViews = slots.stream()
                .map(s -> toSlotView(s, assignedCollegeId, today))
                .toList();
        List<SlotDemandMetricView> metrics = slots.stream()
                .map(s -> new SlotDemandMetricView(
                        s.getId(),
                        s.getSlotName(),
                        s.getSlotType(),
                        s.getStartTime(),
                        s.getEndTime(),
                        interestRepository.countByCollegeIdAndSlotIdAndTargetDate(assignedCollegeId, s.getId(), today),
                        orderRepository.countByCollegeIdAndSlotIdAndTargetDeliveryDateAndStatusNotIn(
                                assignedCollegeId, s.getId(), today, CANCELLED_ONLY),
                        s.getOffSlotThresholdInr()))
                .toList();
        List<CampusOrderView> orders = orderRepository.findAllByCollegeIdOrderByCreatedAtDesc(assignedCollegeId)
                .stream()
                .map(CampusOrderView::from)
                .toList();

        return new CollegeOrderingOverviewResponse(
                college.getId(),
                college.getName(),
                college.getOnboardingStatus(),
                college.getServiceabilityStatus(),
                pickupPoints,
                slotViews,
                metrics,
                buildOffSlotDemandProgress(assignedCollegeId, slots, config, today),
                orders
        );
    }

    @Transactional
    public PickupPointView createPickupPoint(
            WolfyPrincipal principal,
            UpsertPickupPointRequest request,
            String ipAddress) {
        UUID collegeId = enforceCollegeAdminScope(principal, principal.collegeId());
        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
        String cleanName = request.name().trim();
        if (pickupPointRepository.existsByCollegeIdAndNameIgnoreCase(collegeId, cleanName)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_PICKUP_POINT",
                    "A campus pickup point with this name already exists for your college");
        }

        if (Boolean.TRUE.equals(request.defaultPoint())) {
            clearDefaultPickupPoints(collegeId);
        }

        CampusPickupPoint point = new CampusPickupPoint();
        point.setCollege(college);
        point.setName(cleanName);
        point.setLandmarkDetails(request.landmarkDetails() != null ? request.landmarkDetails().trim() : null);
        point.setDefaultPoint(Boolean.TRUE.equals(request.defaultPoint()));
        point.setActive(request.active() == null || Boolean.TRUE.equals(request.active()));

        CampusPickupPoint saved = pickupPointRepository.save(point);
        auditService.record(principal.userId(), "CAMPUS_PICKUP_POINT_CREATED", principal.email(), ipAddress,
                "College=" + collegeId + ", pickupPoint=" + saved.getName());
        return toPickupView(saved);
    }

    @Transactional
    public PickupPointView updatePickupPoint(
            WolfyPrincipal principal,
            UUID pickupPointId,
            UpsertPickupPointRequest request,
            String ipAddress) {
        UUID collegeId = enforceCollegeAdminScope(principal, principal.collegeId());
        CampusPickupPoint point = pickupPointRepository.findByIdAndCollegeId(pickupPointId, collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Pickup point not found for your assigned college"));
        String cleanName = request.name().trim();
        if (pickupPointRepository.existsByCollegeIdAndNameIgnoreCaseAndIdNot(collegeId, cleanName, pickupPointId)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_PICKUP_POINT",
                    "Another pickup point with this name already exists for your college");
        }
        if (Boolean.TRUE.equals(request.defaultPoint())) {
            clearDefaultPickupPoints(collegeId);
        }

        point.setName(cleanName);
        point.setLandmarkDetails(request.landmarkDetails() != null ? request.landmarkDetails().trim() : null);
        if (request.defaultPoint() != null) point.setDefaultPoint(request.defaultPoint());
        if (request.active() != null) point.setActive(request.active());

        CampusPickupPoint saved = pickupPointRepository.save(point);
        auditService.record(principal.userId(), "CAMPUS_PICKUP_POINT_UPDATED", principal.email(), ipAddress,
                "College=" + collegeId + ", pickupPointId=" + saved.getId() + ", active=" + saved.isActive());
        return toPickupView(saved);
    }

    public DeliverySlotView createDeliverySlot(
            WolfyPrincipal principal,
            UpsertDeliverySlotRequest request,
            String ipAddress) {
        UUID collegeId = enforceCollegeAdminScope(principal, principal.collegeId());
        validateSlotRequest(request);
        String slotCode = request.slotCode().trim().toUpperCase();

        persistenceHelper.ensureCollegeDefaultsCommitted(collegeId);
        DeliverySlotView view = transactionTemplate.execute(status -> {
            College college = collegeRepository.findById(collegeId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
            if (slotRepository.existsByCollegeIdAndSlotCodeIgnoreCase(collegeId, slotCode)) {
                throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_SLOT_CODE",
                        "A delivery slot with code '" + slotCode + "' already exists for this college");
            }
            CampusDeliverySlot slot = new CampusDeliverySlot();
            slot.setCollege(college);
            applySlotFields(slot, request, slotCode, collegeId);
            CampusDeliverySlot saved = slotRepository.save(slot);
            auditService.record(principal.userId(), "CAMPUS_SLOT_CREATED", principal.email(), ipAddress,
                    "College=" + collegeId + ", slotCode=" + saved.getSlotCode() + ", type=" + saved.getSlotType());
            return toSlotView(saved, collegeId, LocalDate.now(operationsService.resolveCollegeZone(college)));
        });

        College college = collegeRepository.findById(collegeId).orElseThrow();
        operationsService.generateUpcomingOccurrences(college, 7);
        return view;
    }

    public DeliverySlotView updateDeliverySlot(
            WolfyPrincipal principal,
            UUID slotId,
            UpsertDeliverySlotRequest request,
            String ipAddress) {
        UUID collegeId = enforceCollegeAdminScope(principal, principal.collegeId());
        validateSlotRequest(request);
        String slotCode = request.slotCode().trim().toUpperCase();

        DeliverySlotView view = transactionTemplate.execute(status -> {
            CampusDeliverySlot slot = slotRepository.findByIdAndCollegeId(slotId, collegeId)
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                            "Delivery slot does not belong to your assigned college"));
            if (slotRepository.existsByCollegeIdAndSlotCodeIgnoreCaseAndIdNot(collegeId, slotCode, slotId)) {
                throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_SLOT_CODE",
                        "Another delivery slot with code '" + slotCode + "' already exists for this college");
            }
            applySlotFields(slot, request, slotCode, collegeId);
            CampusDeliverySlot saved = slotRepository.save(slot);
            auditService.record(principal.userId(), "CAMPUS_SLOT_UPDATED", principal.email(), ipAddress,
                    "College=" + collegeId + ", slotId=" + saved.getId()
                            + ", window=" + saved.getStartTime() + "-" + saved.getEndTime());
            return toSlotView(saved, collegeId, LocalDate.now(operationsService.resolveCollegeZone(slot.getCollege())));
        });

        College college = collegeRepository.findById(collegeId).orElseThrow();
        operationsService.generateUpcomingOccurrences(college, 7);
        return view;
    }

    @Transactional
    public CampusOrderView updateOrderStatusByCollegeAdmin(
            WolfyPrincipal principal,
            UUID orderId,
            UpdateCampusOrderStatusRequest request,
            String ipAddress) {
        UUID collegeId = enforceCollegeAdminScope(principal, principal.collegeId());
        CampusOrder order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Campus order was not found"));
        if (!order.getCollege().getId().equals(collegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only manage orders belonging to their assigned college");
        }
        CampusOrderStatus prev = order.getStatus();
        order.setStatus(request.status());
        CampusOrder saved = orderRepository.save(order);
        auditService.record(principal.userId(), "CAMPUS_ORDER_STATUS_UPDATED", principal.email(), ipAddress,
                "Order=" + saved.getOrderNumber() + ", " + prev + " -> " + saved.getStatus());
        return CampusOrderView.from(saved);
    }

    // -------------------------------------------------------------------------
    // Platform Administrator Configuration & Oversight
    // -------------------------------------------------------------------------

    @Transactional
    public PlatformOrderingConfigView getPlatformConfig() {
        return PlatformOrderingConfigView.from(loadOrCreatePlatformConfig(), swiggyProperties.isEnabled());
    }

    @Transactional
    public PlatformOrderingConfigView updatePlatformConfig(
            WolfyPrincipal principal,
            UpdatePlatformOrderingConfigRequest request,
            String ipAddress) {
        if (!request.defaultLunchEnd().isAfter(request.defaultLunchStart())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SLOT_WINDOW",
                    "Default Lunch end time must be after start time");
        }
        if (!request.defaultEveningEnd().isAfter(request.defaultEveningStart())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SLOT_WINDOW",
                    "Default Evening end time must be after start time");
        }

        PlatformOrderingConfig config = loadOrCreatePlatformConfig();
        config.setActiveProvider(request.activeProvider());
        config.setDefaultLunchStart(request.defaultLunchStart());
        config.setDefaultLunchEnd(request.defaultLunchEnd());
        config.setDefaultEveningStart(request.defaultEveningStart());
        config.setDefaultEveningEnd(request.defaultEveningEnd());
        config.setDefaultScheduledDeliveryFeeInr(request.defaultScheduledDeliveryFeeInr());
        config.setDefaultVerifiedStudentDeliveryFeeInr(request.defaultVerifiedStudentDeliveryFeeInr());
        config.setDefaultVerifiedStudentDiscountPct(request.defaultVerifiedStudentDiscountPct());
        config.setDefaultOffSlotDeliveryFeeInr(request.defaultOffSlotDeliveryFeeInr());
        config.setDefaultOffSlotDemandThresholdInr(request.defaultOffSlotDemandThresholdInr());
        config.setUpdatedBy(principal.userId());

        PlatformOrderingConfig saved = configRepository.save(config);
        auditService.record(principal.userId(), "PLATFORM_ORDERING_CONFIG_UPDATED", principal.email(), ipAddress,
                "activeProvider=" + saved.getActiveProvider()
                        + ", lunch=" + saved.getDefaultLunchStart() + "-" + saved.getDefaultLunchEnd()
                        + ", evening=" + saved.getDefaultEveningStart() + "-" + saved.getDefaultEveningEnd()
                        + ", offSlotThreshold=" + saved.getDefaultOffSlotDemandThresholdInr());
        return PlatformOrderingConfigView.from(saved, swiggyProperties.isEnabled());
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    private PlatformOrderingConfig loadOrCreatePlatformConfig() {
        return persistenceHelper.loadOrCreatePlatformConfigCommitted();
    }

    private void ensureCollegeDefaults(College college, PlatformOrderingConfig config) {
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
    }

    private void validateSlotRequest(UpsertDeliverySlotRequest request) {
        if (!request.endTime().isAfter(request.startTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SLOT_WINDOW",
                    "Delivery slot end time must be after start time");
        }
        if (request.effectiveStartDate() != null && request.effectiveEndDate() != null
                && request.effectiveEndDate().isBefore(request.effectiveStartDate())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EFFECTIVE_DATES",
                    "Effective end date cannot be before effective start date");
        }
        if (request.operatingDays() != null && !request.operatingDays().isBlank()) {
            operationsService.parseOperatingDays(request.operatingDays());
        }
        if (request.slotType() == CampusSlotType.SCHEDULED_SLOT) {
            if (request.minOrderValueInr() != null
                    || request.minStudentCount() != null
                    || request.offSlotThresholdInr() != null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "SCHEDULED_SLOT_THRESHOLD_FORBIDDEN",
                        "Regular scheduled campus slots must never require a minimum order value, minimum student count, or combined-demand threshold");
            }
        }
    }

    private void applySlotFields(
            CampusDeliverySlot slot, UpsertDeliverySlotRequest request, String slotCode, UUID collegeId) {
        slot.setSlotCode(slotCode);
        slot.setSlotName(request.slotName().trim());
        slot.setSlotType(request.slotType());
        slot.setStartTime(request.startTime());
        slot.setEndTime(request.endTime());
        slot.setCutoffMinutesBefore(request.cutoffMinutesBefore() != null ? request.cutoffMinutesBefore() : 30);
        slot.setBaseDeliveryFeeInr(request.baseDeliveryFeeInr());
        slot.setVerifiedStudentDeliveryFeeInr(request.verifiedStudentDeliveryFeeInr());
        slot.setVerifiedStudentDiscountPct(request.verifiedStudentDiscountPct());
        if (request.operatingDays() != null && !request.operatingDays().isBlank()) {
            slot.setOperatingDays(operationsService.normalizeOperatingDaysCsv(request.operatingDays()));
        }
        if (request.effectiveStartDate() != null) {
            slot.setEffectiveStartDate(request.effectiveStartDate());
        }
        slot.setEffectiveEndDate(request.effectiveEndDate());
        if (request.defaultPickupPointId() != null) {
            CampusPickupPoint defaultPt = pickupPointRepository.findByIdAndCollegeId(
                    request.defaultPickupPointId(), collegeId)
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                            "Default pickup point does not belong to this college"));
            slot.setDefaultPickupPoint(defaultPt);
        }
        if (request.paused() != null) {
            slot.setPaused(request.paused());
        }
        if (request.slotType() == CampusSlotType.SCHEDULED_SLOT) {
            slot.setMinOrderValueInr(null);
            slot.setMinStudentCount(null);
            slot.setOffSlotThresholdInr(null);
        } else {
            slot.setMinOrderValueInr(request.minOrderValueInr());
            slot.setMinStudentCount(request.minStudentCount());
            slot.setOffSlotThresholdInr(request.offSlotThresholdInr());
        }
        if (request.active() != null) {
            slot.setActive(request.active());
        }
    }

    private void clearDefaultPickupPoints(UUID collegeId) {
        List<CampusPickupPoint> existing = pickupPointRepository
                .findAllByCollegeIdOrderByDefaultPointDescNameAsc(collegeId);
        for (CampusPickupPoint point : existing) {
            if (point.isDefaultPoint()) {
                point.setDefaultPoint(false);
                pickupPointRepository.save(point);
            }
        }
    }

    private OffSlotDemandProgress buildOffSlotDemandProgress(
            UUID collegeId,
            List<CampusDeliverySlot> slots,
            PlatformOrderingConfig config,
            LocalDate date) {
        CampusDeliverySlot offSlot = slots.stream()
                .filter(s -> s.getSlotType() == CampusSlotType.FLEXIBLE_OFF_SLOT)
                .findFirst()
                .orElse(null);
        BigDecimal threshold = offSlot != null && offSlot.getOffSlotThresholdInr() != null
                ? offSlot.getOffSlotThresholdInr()
                : config.getDefaultOffSlotDemandThresholdInr();
        BigDecimal combined = orderRepository.sumItemSubtotalByCollegeModeDateExcludingStatuses(
                collegeId, CampusSlotType.FLEXIBLE_OFF_SLOT, date, CANCELLED_ONLY);
        long orderCount = offSlot == null ? 0 : orderRepository.countByCollegeIdAndSlotIdAndTargetDeliveryDateAndStatusNotIn(
                collegeId, offSlot.getId(), date, CANCELLED_ONLY);
        return new OffSlotDemandProgress(date, combined, threshold, false, orderCount);
    }

    private boolean isEligibleForVerifiedBenefit(User student, College college) {
        return student.isCollegeVerified()
                && college.getOnboardingStatus() == CollegeOnboardingStatus.VERIFIED;
    }

    private String buildBenefitEligibilityMessage(User student, College college) {
        if (college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {
            return "College registration is currently " + college.getOnboardingStatus()
                    + ". Campus student discounts activate once your institution is verified by Wolfy.";
        }
        if (!student.isCollegeVerified()) {
            return "Student college ID verification is pending by your College Administrator. Standard pricing applies until verified.";
        }
        return "College identity verified: eligible for campus delivery discounts on configured slots.";
    }

    private Map<String, QuoteLineItemRequest> consolidateItems(List<QuoteLineItemRequest> raw) {
        Map<String, QuoteLineItemRequest> map = new LinkedHashMap<>();
        for (QuoteLineItemRequest item : raw) {
            String key = item.itemId().trim();
            QuoteLineItemRequest prev = map.get(key);
            if (prev == null) {
                map.put(key, new QuoteLineItemRequest(key, item.quantity()));
            } else {
                map.put(key, new QuoteLineItemRequest(key, prev.quantity() + item.quantity()));
            }
        }
        return map;
    }

    private LocalDate normalizeTargetDate(LocalDate requestedDate, College college) {
        LocalDate today = LocalDate.now(operationsService.resolveCollegeZone(college));
        if (requestedDate == null) return today;
        if (requestedDate.isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PAST_DELIVERY_DATE",
                    "Target delivery date cannot be in the past");
        }
        if (requestedDate.isAfter(today.plusDays(14))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DATE_TOO_FAR",
                    "Delivery date must be within the next 14 days");
        }
        return requestedDate;
    }

    private User loadStudentWithCollege(UUID userId) {
        return userRepository.findWithCollegeById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Student account not found"));
    }

    private College requireUserCollege(User user) {
        if (user.getCollege() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_NOT_ASSIGNED",
                    "No college is associated with your student account");
        }
        return user.getCollege();
    }

    private UUID enforceCollegeAdminScope(WolfyPrincipal principal, UUID targetCollegeId) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_COLLEGE_ASSIGNED",
                    "No college is assigned to this administrator account");
        }
        if (targetCollegeId != null && !principal.collegeId().equals(targetCollegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only manage their assigned college");
        }
        return principal.collegeId();
    }

    private PickupPointView toPickupView(CampusPickupPoint p) {
        return new PickupPointView(
                p.getId(),
                p.getCollege().getId(),
                p.getName(),
                p.getLandmarkDetails(),
                p.isDefaultPoint(),
                p.isActive()
        );
    }

    private DeliverySlotView toSlotView(CampusDeliverySlot s, UUID collegeId, LocalDate today) {
        long interestCount = interestRepository.countByCollegeIdAndSlotIdAndTargetDate(collegeId, s.getId(), today);
        long orderCount = orderRepository.countByCollegeIdAndSlotIdAndTargetDeliveryDateAndStatusNotIn(
                collegeId, s.getId(), today, CANCELLED_ONLY);
        return new DeliverySlotView(
                s.getId(),
                collegeId,
                s.getSlotCode(),
                s.getSlotName(),
                s.getSlotType(),
                s.getStartTime(),
                s.getEndTime(),
                s.getCutoffMinutesBefore(),
                s.getBaseDeliveryFeeInr(),
                s.getVerifiedStudentDeliveryFeeInr(),
                s.getVerifiedStudentDiscountPct(),
                s.getOffSlotThresholdInr(),
                s.getOperatingDays(),
                s.getEffectiveStartDate(),
                s.getEffectiveEndDate(),
                s.getDefaultPickupPoint() != null ? s.getDefaultPickupPoint().getId() : null,
                s.isPaused(),
                s.isActive(),
                interestCount,
                orderCount
        );
    }

    private String generateOrderNumber() {
        return "WLF-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}

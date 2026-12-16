package com.wolfy.backend.foxy;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.api.dto.CampusBenefitDtos.BenefitOfferView;
import com.wolfy.backend.api.dto.CampusBenefitDtos.StudentBenefitsWalletResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotOccurrenceView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SlotInterestView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.StudentOrderingContextResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.StudentFlexibleOffSlotWorkspaceResponse;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyStatusResponse;
import com.wolfy.backend.config.GeminiProperties;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CampusBenefitsService;
import com.wolfy.backend.service.CampusDeliveryOperationsService;
import com.wolfy.backend.service.CampusOrderingService;
import com.wolfy.backend.service.FlexibleOffSlotService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gathers ONLY the authenticated student's authorized campus context, slots, pickup points,
 * catalog items, verified benefits, personal orders, and flexible off-slot state.
 * Strips PII (email, phone, studentIdCode) and injection-like tag markers before LLM prompting.
 */
@Service
public class FoxyContextService {

    private static final List<String> QUICK_PROMPTS = List.of(
            "What food is available on my campus?",
            "When is the next delivery slot & pickup point?",
            "Am I eligible for student discounts?",
            "What is happening with my order?",
            "How does flexible off-slot delivery work?",
            "How can I submit slot demand interest?"
    );

    private static final List<String> EXTENSIBLE_CAPABILITIES = List.of(
            "CAMPUS_GROUNDED_QA",
            "CATALOG_AND_SCHEDULE_LOOKUP",
            "SERVER_VERIFIED_ACTION_PROPOSAL",
            "VOICE_INPUT_READY",
            "MULTILINGUAL_READY"
    );

    private final CampusOrderingService orderingService;
    private final CampusDeliveryOperationsService operationsService;
    private final CampusBenefitsService benefitsService;
    private final FlexibleOffSlotService flexibleOffSlotService;
    private final GeminiProperties geminiProperties;
    private final ObjectMapper objectMapper;

    public FoxyContextService(
            CampusOrderingService orderingService,
            CampusDeliveryOperationsService operationsService,
            CampusBenefitsService benefitsService,
            FlexibleOffSlotService flexibleOffSlotService,
            GeminiProperties geminiProperties,
            ObjectMapper objectMapper) {
        this.orderingService = orderingService;
        this.operationsService = operationsService;
        this.benefitsService = benefitsService;
        this.flexibleOffSlotService = flexibleOffSlotService;
        this.geminiProperties = geminiProperties;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public FoxyStatusResponse getStatusForStudent(WolfyPrincipal principal) {
        StudentOrderingContextResponse ctx = orderingService.getStudentContext(principal);
        List<SlotOccurrenceView> upcoming = operationsService.getUpcomingOccurrencesForStudent(principal, 3);
        StudentBenefitsWalletResponse wallet = benefitsService.getStudentWallet(principal);
        List<CampusOrderView> orders = orderingService.getStudentOrders(principal);

        long activeOrders = orders.stream()
                .filter(o -> o.status() != com.wolfy.backend.domain.CampusOrderStatus.DELIVERED
                        && o.status() != com.wolfy.backend.domain.CampusOrderStatus.CANCELLED)
                .count();

        return new FoxyStatusResponse(
                geminiProperties.isConfigured(),
                geminiProperties.getModel(),
                ctx.collegeId(),
                ctx.collegeName(),
                ctx.campusCode(),
                ctx.collegeOnboardingStatus(),
                ctx.collegeServiceabilityStatus(),
                ctx.studentCollegeVerified(),
                ctx.mockCatalogActive(),
                (int) activeOrders,
                (int) upcoming.stream().filter(SlotOccurrenceView::openForOrdering).count(),
                wallet.availableOffers().size(),
                QUICK_PROMPTS,
                EXTENSIBLE_CAPABILITIES
        );
    }

    @Transactional(readOnly = true)
    public AuthorizedCampusSnapshot buildSnapshotForStudent(WolfyPrincipal principal) {
        StudentOrderingContextResponse ctx = orderingService.getStudentContext(principal);
        List<SlotOccurrenceView> upcoming = operationsService.getUpcomingOccurrencesForStudent(principal, 3);
        List<CampusFoodVendorView> vendors = orderingService.listVendorsForStudent(principal, null, null);
        List<CampusVendorMenuView> menus = vendors.stream()
                .map(v -> orderingService.getVendorMenuForStudent(principal, v.id()))
                .toList();
        StudentBenefitsWalletResponse wallet = benefitsService.getStudentWallet(principal);
        List<CampusOrderView> myOrders = orderingService.getStudentOrders(principal);
        List<SlotInterestView> myInterests = orderingService.getMyInterests(principal);
        StudentFlexibleOffSlotWorkspaceResponse flexWorkspace = flexibleOffSlotService.getStudentWorkspace(principal, null);

        Map<String, Object> safePayload = new LinkedHashMap<>();
        Map<String, Object> campusMap = new LinkedHashMap<>();
        campusMap.put("collegeId", ctx.collegeId());
        campusMap.put("collegeName", sanitizeData(ctx.collegeName(), 120));
        campusMap.put("campusCode", sanitizeData(ctx.campusCode(), 48));
        campusMap.put("wolfyRegistrationStatus", ctx.collegeOnboardingStatus().name());
        campusMap.put("externalSwiggyServiceabilityStatus", ctx.collegeServiceabilityStatus().name());
        campusMap.put("studentCollegeVerified", ctx.studentCollegeVerified());
        campusMap.put("eligibleForVerifiedBenefits", ctx.eligibleForVerifiedBenefits());
        campusMap.put("benefitStatusMessage", sanitizeData(ctx.benefitStatusMessage(), 220));
        campusMap.put("activeProvider", ctx.activeProvider().name());
        campusMap.put("mockCatalogActive", ctx.mockCatalogActive());
        campusMap.put("providerDisclaimer", sanitizeData(ctx.providerDisclaimer(), 260));
        safePayload.put("campus", campusMap);

        safePayload.put("pickupPoints", ctx.pickupPoints().stream()
                .map(p -> Map.of(
                        "pickupPointId", p.id(),
                        "name", sanitizeData(p.name(), 120),
                        "landmarkDetails", sanitizeData(p.landmarkDetails(), 160),
                        "defaultPoint", p.defaultPoint()))
                .toList());

        safePayload.put("configuredSlots", ctx.deliverySlots().stream()
                .map(s -> Map.of(
                        "slotId", s.id(),
                        "slotCode", sanitizeData(s.slotCode(), 48),
                        "slotName", sanitizeData(s.slotName(), 100),
                        "slotType", s.slotType().name(),
                        "window", s.startTime() + " - " + s.endTime(),
                        "baseDeliveryFeeInr", s.baseDeliveryFeeInr(),
                        "verifiedStudentDeliveryFeeInr", s.verifiedStudentDeliveryFeeInr(),
                        "verifiedStudentDiscountPct", s.verifiedStudentDiscountPct(),
                        "offSlotThresholdInr", s.offSlotThresholdInr() != null ? s.offSlotThresholdInr() : 0))
                .toList());

        safePayload.put("upcomingOccurrencesNext3Days", upcoming.stream()
                .limit(12)
                .map(o -> Map.of(
                        "slotId", o.slotId(),
                        "slotName", sanitizeData(o.slotName(), 80),
                        "slotType", o.slotType().name(),
                        "deliveryDate", o.deliveryDate().toString(),
                        "window", o.startTime() + " - " + o.endTime(),
                        "pickupPointId", o.pickupPointId(),
                        "pickupPointName", sanitizeData(o.pickupPointName(), 100),
                        "openForOrdering", o.openForOrdering(),
                        "closureReason", sanitizeData(o.closureReason(), 120)))
                .toList());

        safePayload.put("foodCatalog", menus.stream()
                .map(m -> Map.of(
                        "vendorId", sanitizeData(m.vendor().id(), 60),
                        "vendorName", sanitizeData(m.vendor().name(), 100),
                        "mockData", m.vendor().mockData(),
                        "cuisines", m.vendor().cuisines(),
                        "items", m.items().stream()
                                .map(it -> Map.of(
                                        "itemId", sanitizeData(it.id(), 48),
                                        "name", sanitizeData(it.name(), 100),
                                        "category", sanitizeData(it.category(), 48),
                                        "priceInr", it.priceInr(),
                                        "veg", it.veg(),
                                        "inStock", it.inStock(),
                                        "mockData", it.mockData()))
                                .toList()))
                .toList());

        safePayload.put("studentBenefits", Map.of(
                "eligibleForVerifiedBenefits", wallet.eligibleForVerifiedBenefits(),
                "eligibilitySummary", sanitizeData(wallet.eligibilitySummary(), 200),
                "availableOffers", wallet.availableOffers().stream().map(this::toSafeOfferMap).toList(),
                "lockedOffersWithReasons", wallet.ineligibleOffers().stream().map(this::toSafeOfferMap).toList()
        ));

        // Only THIS authenticated student's orders & interests (capped cleanly)
        safePayload.put("myOrdersLatest5", myOrders.stream()
                .limit(5)
                .map(o -> Map.of(
                        "orderNumber", sanitizeData(o.orderNumber(), 40),
                        "orderMode", o.orderMode().name(),
                        "targetDeliveryDate", o.targetDeliveryDate().toString(),
                        "slotName", sanitizeData(o.slotName(), 80),
                        "pickupPointName", sanitizeData(o.pickupPointName(), 100),
                        "vendorName", sanitizeData(o.vendorName(), 100),
                        "status", o.status().name(),
                        "totalPayableInr", o.totalPayableInr(),
                        "mockOrder", o.mockOrder()))
                .toList());

        safePayload.put("mySlotInterestsLatest5", myInterests.stream()
                .limit(5)
                .map(i -> Map.of(
                        "slotName", sanitizeData(i.slotName(), 80),
                        "targetDate", i.targetDate().toString(),
                        "preferredCategory", sanitizeData(i.preferredCategory(), 60)))
                .toList());

        safePayload.put("flexibleOffSlotStatus", Map.of(
                "todayDemandWindow", Map.of(
                        "deliveryDate", flexWorkspace.selectedWindowSummary().deliveryDate().toString(),
                        "combinedDemandInr", flexWorkspace.selectedWindowSummary().combinedDemandInr(),
                        "illustrativeThresholdInr", flexWorkspace.selectedWindowSummary().illustrativeThresholdInr(),
                        "remainingToThresholdInr", flexWorkspace.selectedWindowSummary().remainingToThresholdInr(),
                        "thresholdSignalReached", flexWorkspace.selectedWindowSummary().thresholdSignalReached(),
                        "baseDeliveryFeeInr", flexWorkspace.selectedWindowSummary().baseDeliveryFeeInr(),
                        "additionalOffSlotFeeInr", flexWorkspace.selectedWindowSummary().additionalOffSlotFeeInr(),
                        "policyNotice", sanitizeData(flexWorkspace.selectedWindowSummary().policyNotice(), 240)),
                "myFlexibleRequestsLatest5", flexWorkspace.myRequests().stream()
                        .limit(5)
                        .map(fr -> Map.of(
                                "requestNumber", sanitizeData(fr.requestNumber(), 40),
                                "requestedDeliveryDate", fr.requestedDeliveryDate().toString(),
                                "window", fr.requestedStartTime() + " - " + fr.requestedEndTime(),
                                "status", fr.status().name(),
                                "fulfillmentConfirmed", fr.fulfillmentConfirmed(),
                                "totalEstimatedPayableInr", fr.totalEstimatedPayableInr()))
                        .toList()
        ));

        try {
            return new AuthorizedCampusSnapshot(ctx.mockCatalogActive(), objectMapper.writeValueAsString(safePayload));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize authorized Foxy campus context", e);
        }
    }

    private Map<String, Object> toSafeOfferMap(BenefitOfferView o) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("offerCode", sanitizeData(o.offerCode(), 48));
        m.put("title", sanitizeData(o.title(), 120));
        m.put("benefitType", o.benefitType().name());
        m.put("requiresCouponCode", o.requiresCouponCode());
        m.put("validUntil", o.validUntil().toString());
        m.put("studentEligible", o.studentEligible());
        if (o.eligibilityNote() != null) {
            m.put("reason", sanitizeData(o.eligibilityNote(), 160));
        }
        return m;
    }

    public static String sanitizeData(String input, int maxLen) {
        if (input == null) {
            return "";
        }
        String cleaned = input
                .replace('<', ' ')
                .replace('>', ' ')
                .replaceAll("[\\r\\n\\t]+", " ")
                .replaceAll("\\s{2,}", " ")
                .trim();
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen) : cleaned;
    }

    public record AuthorizedCampusSnapshot(boolean mockCatalogActive, String json) {
    }
}

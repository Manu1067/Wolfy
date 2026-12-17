package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.CampusBenefitDtos.StudentBenefitsWalletResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.OrderTimelineStepView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotOccurrenceView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.StudentOrderDeliveryStatusResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusCartQuoteRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusCartQuoteResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodVendorView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PlaceCampusOrderRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SlotInterestView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.StudentOrderingContextResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.SubmitSlotInterestRequest;
import com.wolfy.backend.api.dto.CampusPoolDtos.StudentCampusPoolResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotQuoteRequest;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotQuoteResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotRequestView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.StudentFlexibleOffSlotWorkspaceResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.SubmitFlexibleOffSlotRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.StudentPickupQrResponse;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CampusBenefitsService;
import com.wolfy.backend.service.CampusDeliveryOperationsService;
import com.wolfy.backend.service.CampusOrderingService;
import com.wolfy.backend.service.CampusPickupQrService;
import com.wolfy.backend.service.CampusPoolService;
import com.wolfy.backend.service.FlexibleOffSlotService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Student-facing endpoints for Wolfy's campus-first scheduled delivery ordering workflow.
 * Does not require personal Swiggy OAuth authentication.
 */
@RestController
@RequestMapping("/api/v1/campus-ordering")
@PreAuthorize("hasRole('STUDENT')")
public class CampusOrderingController {

    private final CampusOrderingService orderingService;
    private final CampusDeliveryOperationsService operationsService;
    private final CampusPoolService poolService;
    private final CampusBenefitsService benefitsService;
    private final FlexibleOffSlotService flexibleOffSlotService;
    private final CampusPickupQrService pickupQrService;

    public CampusOrderingController(
            CampusOrderingService orderingService,
            CampusDeliveryOperationsService operationsService,
            CampusPoolService poolService,
            CampusBenefitsService benefitsService,
            FlexibleOffSlotService flexibleOffSlotService,
            CampusPickupQrService pickupQrService) {
        this.orderingService = orderingService;
        this.operationsService = operationsService;
        this.poolService = poolService;
        this.benefitsService = benefitsService;
        this.flexibleOffSlotService = flexibleOffSlotService;
        this.pickupQrService = pickupQrService;
    }

    @GetMapping("/context")
    public StudentOrderingContextResponse context(@AuthenticationPrincipal WolfyPrincipal principal) {
        return orderingService.getStudentContext(principal);
    }

    @GetMapping("/benefits/wallet")
    public StudentBenefitsWalletResponse benefitsWallet(@AuthenticationPrincipal WolfyPrincipal principal) {
        return benefitsService.getStudentWallet(principal);
    }

    @GetMapping("/pool")
    public StudentCampusPoolResponse campusPool(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) UUID slotId) {
        return poolService.getStudentCampusPool(principal, date, slotId);
    }

    @GetMapping("/slots/upcoming")
    public List<SlotOccurrenceView> upcomingSlots(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(defaultValue = "7") int days) {
        return operationsService.getUpcomingOccurrencesForStudent(principal, Math.max(1, Math.min(days, 14)));
    }

    @GetMapping("/slots/{occurrenceId}")
    public SlotOccurrenceView slotOccurrence(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID occurrenceId) {
        return operationsService.getOccurrenceForStudent(principal, occurrenceId);
    }

    @GetMapping("/vendors")
    public List<CampusFoodVendorView> vendors(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String category) {
        return orderingService.listVendorsForStudent(principal, query, category);
    }

    @GetMapping("/vendors/{vendorId}/menu")
    public CampusVendorMenuView vendorMenu(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable String vendorId) {
        return orderingService.getVendorMenuForStudent(principal, vendorId);
    }

    @PostMapping("/cart/quote")
    public CampusCartQuoteResponse quoteCart(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CampusCartQuoteRequest request) {
        return orderingService.quoteCart(principal, request);
    }

    @PostMapping("/orders")
    public CampusOrderView placeOrder(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody PlaceCampusOrderRequest request) {
        return orderingService.placeCampusOrder(principal, request);
    }

    @GetMapping("/orders")
    public List<CampusOrderView> myOrders(@AuthenticationPrincipal WolfyPrincipal principal) {
        return orderingService.getStudentOrders(principal);
    }

    @GetMapping("/orders/{orderId}/timeline")
    public List<OrderTimelineStepView> orderTimeline(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId) {
        return operationsService.getStudentOrderTimeline(principal, orderId);
    }

    @GetMapping("/orders/{orderId}/delivery-status")
    public StudentOrderDeliveryStatusResponse orderDeliveryStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId) {
        return operationsService.getStudentOrderDeliveryStatus(principal, orderId);
    }

    @PostMapping("/orders/{orderId}/cancel")
    public CampusOrderView cancelOrder(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId) {
        return orderingService.cancelStudentOrder(principal, orderId);
    }

    @GetMapping("/orders/{orderId}/pickup-qr")
    public StudentPickupQrResponse getOrderPickupQr(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId) {
        return pickupQrService.getOrCreateStudentOrderQr(principal, orderId);
    }

    @PostMapping("/orders/{orderId}/pickup-qr/regenerate")
    public StudentPickupQrResponse regenerateOrderPickupQr(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId) {
        return pickupQrService.regenerateStudentOrderQr(principal, orderId);
    }

    @PostMapping("/interests")
    public SlotInterestView submitInterest(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody SubmitSlotInterestRequest request) {
        return orderingService.submitSlotInterest(principal, request);
    }

    @GetMapping("/interests/mine")
    public List<SlotInterestView> myInterests(@AuthenticationPrincipal WolfyPrincipal principal) {
        return orderingService.getMyInterests(principal);
    }

    @DeleteMapping("/interests/{interestId}")
    public Map<String, Object> withdrawInterest(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID interestId) {
        poolService.withdrawSlotInterest(principal, interestId);
        return Map.of("withdrawn", true, "interestId", interestId);
    }

    // -------------------------------------------------------------------------
    // Phase 8: Separate Flexible Off-Slot Campus Delivery Workflow
    // -------------------------------------------------------------------------

    @GetMapping("/flexible-off-slot/workspace")
    public StudentFlexibleOffSlotWorkspaceResponse flexibleOffSlotWorkspace(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return flexibleOffSlotService.getStudentWorkspace(principal, date);
    }

    @PostMapping("/flexible-off-slot/quote")
    public FlexibleOffSlotQuoteResponse quoteFlexibleOffSlot(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody FlexibleOffSlotQuoteRequest request) {
        return flexibleOffSlotService.quoteRequest(principal, request);
    }

    @PostMapping("/flexible-off-slot/requests")
    public FlexibleOffSlotRequestView submitFlexibleOffSlotRequest(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody SubmitFlexibleOffSlotRequest request,
            HttpServletRequest httpRequest) {
        return flexibleOffSlotService.submitRequest(principal, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/flexible-off-slot/requests/{requestId}/cancel")
    public FlexibleOffSlotRequestView cancelFlexibleOffSlotRequest(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID requestId,
            HttpServletRequest httpRequest) {
        return flexibleOffSlotService.cancelMyRequest(principal, requestId, httpRequest.getRemoteAddr());
    }
}

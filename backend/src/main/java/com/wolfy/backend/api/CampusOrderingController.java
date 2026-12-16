package com.wolfy.backend.api;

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
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CampusDeliveryOperationsService;
import com.wolfy.backend.service.CampusOrderingService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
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

    public CampusOrderingController(
            CampusOrderingService orderingService,
            CampusDeliveryOperationsService operationsService) {
        this.orderingService = orderingService;
        this.operationsService = operationsService;
    }

    @GetMapping("/context")
    public StudentOrderingContextResponse context(@AuthenticationPrincipal WolfyPrincipal principal) {
        return orderingService.getStudentContext(principal);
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
}

package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.AssignBatchOrdersRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryBatchDetailResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryBatchSummaryView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryOverviewResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CloseOccurrenceRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CreateDeliveryBatchRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CreateSlotExceptionRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotExceptionView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotOccurrenceView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.UpdateBatchStatusRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CampusDeliveryOperationsService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * College-administrator APIs for Phase 5 scheduled campus delivery operations:
 * occurrences, holiday exceptions, Wolfy delivery batches, status transitions,
 * campus arrival recording, and individual student handover/collection.
 */
@RestController
@RequestMapping("/api/v1/college-admin/campus-delivery")
@PreAuthorize("hasRole('COLLEGE_ADMIN')")
public class CollegeDeliveryOperationsController {

    private final CampusDeliveryOperationsService operationsService;

    public CollegeDeliveryOperationsController(CampusDeliveryOperationsService operationsService) {
        this.operationsService = operationsService;
    }

    @GetMapping("/overview")
    public CampusDeliveryOverviewResponse overview(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(defaultValue = "7") int days) {
        return operationsService.getDeliveryOverviewForAdmin(principal, Math.max(1, Math.min(days, 14)));
    }

    @GetMapping("/occurrences")
    public List<SlotOccurrenceView> occurrences(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(defaultValue = "7") int days) {
        return operationsService.listOccurrencesForAdmin(principal, Math.max(1, Math.min(days, 14)));
    }

    @PostMapping("/occurrences/{occurrenceId}/close")
    public SlotOccurrenceView closeOccurrence(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID occurrenceId,
            @Valid @RequestBody CloseOccurrenceRequest request,
            HttpServletRequest httpRequest) {
        return operationsService.closeOccurrence(principal, occurrenceId, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/exceptions")
    public SlotExceptionView createException(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CreateSlotExceptionRequest request,
            HttpServletRequest httpRequest) {
        return operationsService.createSlotException(principal, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/batches")
    public List<CampusDeliveryBatchSummaryView> batches(@AuthenticationPrincipal WolfyPrincipal principal) {
        return operationsService.listBatchesForAdmin(principal);
    }

    @PostMapping("/batches")
    public CampusDeliveryBatchDetailResponse createBatch(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CreateDeliveryBatchRequest request,
            HttpServletRequest httpRequest) {
        return operationsService.createBatch(principal, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/batches/{batchId}")
    public CampusDeliveryBatchDetailResponse batchDetail(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID batchId) {
        return operationsService.getBatchDetail(principal, batchId);
    }

    @PostMapping("/batches/{batchId}/orders")
    public CampusDeliveryBatchDetailResponse assignOrders(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID batchId,
            @Valid @RequestBody AssignBatchOrdersRequest request,
            HttpServletRequest httpRequest) {
        return operationsService.assignOrdersToBatch(principal, batchId, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/batches/{batchId}/status")
    public CampusDeliveryBatchDetailResponse updateBatchStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID batchId,
            @Valid @RequestBody UpdateBatchStatusRequest request,
            HttpServletRequest httpRequest) {
        return operationsService.updateBatchStatus(principal, batchId, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/orders/{orderId}/mark-collected")
    public CampusOrderView markOrderCollected(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID orderId,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest httpRequest) {
        String note = body != null ? body.get("note") : null;
        return operationsService.markOrderCollected(principal, orderId, note, httpRequest.getRemoteAddr());
    }
}

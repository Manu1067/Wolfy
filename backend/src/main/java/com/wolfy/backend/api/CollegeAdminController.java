package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.AuthResponses.CollegeSummary;
import com.wolfy.backend.api.dto.AuthResponses.UserProfile;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CollegeOrderingOverviewResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.DeliverySlotView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PickupPointView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpdateCampusOrderStatusRequest;
import com.wolfy.backend.api.dto.CampusBenefitDtos.AdminBenefitsOverviewResponse;
import com.wolfy.backend.api.dto.CampusBenefitDtos.BenefitOfferView;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpdateBenefitStatusRequest;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpsertBenefitOfferRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertDeliverySlotRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertPickupPointRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.UpdateBatchStatusRequest;
import com.wolfy.backend.api.dto.CampusPoolDtos.CollegePoolAnalyticsResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.AdminFlexibleOffSlotRequestView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.CollegeFlexibleOffSlotOverviewResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.CreateFlexibleBatchRequest;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleDeliveryBatchView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.ReviewFlexibleOffSlotRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.AdminNotificationsOverviewResponse;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.PickupVerificationHistoryView;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.PublishCampusAnnouncementRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.VerifyPickupQrRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.VerifyPickupQrResponse;
import com.wolfy.backend.api.dto.PortalRequests.UpdateStudentVerificationRequest;
import com.wolfy.backend.domain.AuthAuditEvent;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.AuthAuditEventRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.AuthAuditService;
import com.wolfy.backend.service.CampusBenefitsService;
import com.wolfy.backend.service.CampusNotificationService;
import com.wolfy.backend.service.CampusOrderingService;
import com.wolfy.backend.service.CampusPickupQrService;
import com.wolfy.backend.service.CampusPoolService;
import com.wolfy.backend.service.FlexibleOffSlotService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/college-admin")
@PreAuthorize("hasRole('COLLEGE_ADMIN')")
public class CollegeAdminController {

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final AuthAuditService auditService;
    private final CampusOrderingService campusOrderingService;
    private final CampusPoolService campusPoolService;
    private final CampusBenefitsService campusBenefitsService;
    private final FlexibleOffSlotService flexibleOffSlotService;
    private final CampusPickupQrService pickupQrService;
    private final CampusNotificationService notificationService;
    private final AuthAuditEventRepository auditEventRepository;

    public CollegeAdminController(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            AuthAuditService auditService,
            CampusOrderingService campusOrderingService,
            CampusPoolService campusPoolService,
            CampusBenefitsService campusBenefitsService,
            FlexibleOffSlotService flexibleOffSlotService,
            CampusPickupQrService pickupQrService,
            CampusNotificationService notificationService,
            AuthAuditEventRepository auditEventRepository) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.campusOrderingService = campusOrderingService;
        this.campusPoolService = campusPoolService;
        this.campusBenefitsService = campusBenefitsService;
        this.flexibleOffSlotService = flexibleOffSlotService;
        this.pickupQrService = pickupQrService;
        this.notificationService = notificationService;
        this.auditEventRepository = auditEventRepository;
    }

    @GetMapping("/dashboard")
    @Transactional(readOnly = true)
    public CollegeAdminDashboardResponse dashboard(@AuthenticationPrincipal WolfyPrincipal principal) {
        UUID assignedCollegeId = requireAssignedCollege(principal);
        return buildDashboard(assignedCollegeId);
    }

    @GetMapping("/colleges/{collegeId}")
    @Transactional(readOnly = true)
    public CollegeAdminDashboardResponse collegeDetails(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return buildDashboard(collegeId);
    }

    @GetMapping("/colleges/{collegeId}/students")
    @Transactional(readOnly = true)
    public List<UserProfile> collegeStudents(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @RequestParam(required = false) String query) {
        enforceCollegeAccess(principal, collegeId);
        String needle = query != null && !query.isBlank() ? query.trim().toLowerCase(Locale.ROOT) : null;
        return userRepository.findAllByCollegeIdAndRoleOrderByCreatedAtDesc(collegeId, UserRole.STUDENT)
                .stream()
                .filter(u -> needle == null
                        || u.getDisplayName().toLowerCase(Locale.ROOT).contains(needle)
                        || u.getEmail().toLowerCase(Locale.ROOT).contains(needle)
                        || (u.getStudentIdCode() != null && u.getStudentIdCode().toLowerCase(Locale.ROOT).contains(needle)))
                .map(UserProfile::from)
                .toList();
    }

    @PatchMapping("/colleges/{collegeId}/students/{studentId}/verification")
    @Transactional
    public UserProfile updateStudentCollegeVerification(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID studentId,
            @Valid @RequestBody UpdateStudentVerificationRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        User student = userRepository.findWithCollegeById(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "STUDENT_NOT_FOUND", "Student was not found"));

        if (student.getRole() != UserRole.STUDENT || student.getCollege() == null
                || !student.getCollege().getId().equals(collegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You can only manage students enrolled in your assigned college");
        }

        boolean verified = Boolean.TRUE.equals(request.collegeVerified());
        student.setCollegeVerified(verified);
        student.setCollegeVerificationNote(request.reason() != null && !request.reason().isBlank()
                ? request.reason().trim()
                : (verified ? "Verified by College Administrator" : "Verification revoked or rejected by College Administrator"));
        student.setCollegeVerificationUpdatedAt(Instant.now());
        student.setCollegeVerificationBy(principal.userId());
        student = userRepository.save(student);
        auditService.record(
                principal.userId(),
                "STUDENT_COLLEGE_VERIFICATION_UPDATED",
                principal.email(),
                httpRequest.getRemoteAddr(),
                "College=" + collegeId + ", Student=" + student.getId()
                        + ", verified=" + student.isCollegeVerified()
                        + ", note=" + student.getCollegeVerificationNote());
        return UserProfile.from(student);
    }

    @GetMapping("/colleges/{collegeId}/students/verification-history")
    @Transactional(readOnly = true)
    public List<PlatformAdminController.AuditEventView> collegeStudentVerificationHistory(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        String scopeMarker = "College=" + collegeId;
        return auditEventRepository.findTop25ByOrderByCreatedAtDesc()
                .stream()
                .filter(ev -> "STUDENT_COLLEGE_VERIFICATION_UPDATED".equals(ev.getEventType())
                        && ev.getDetails() != null && ev.getDetails().contains(scopeMarker))
                .map(PlatformAdminController.AuditEventView::from)
                .toList();
    }

    @GetMapping("/campus-ordering/overview")
    public CollegeOrderingOverviewResponse myCollegeOrderingOverview(@AuthenticationPrincipal WolfyPrincipal principal) {
        UUID assigned = requireAssignedCollege(principal);
        return campusOrderingService.getCollegeOrderingOverview(principal, assigned);
    }

    @GetMapping("/colleges/{collegeId}/campus-ordering/overview")
    public CollegeOrderingOverviewResponse collegeOrderingOverview(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.getCollegeOrderingOverview(principal, collegeId);
    }

    @PostMapping("/colleges/{collegeId}/pickup-points")
    public PickupPointView createPickupPoint(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody UpsertPickupPointRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.createPickupPoint(principal, request, httpRequest.getRemoteAddr());
    }

    @PutMapping("/colleges/{collegeId}/pickup-points/{pickupPointId}")
    public PickupPointView updatePickupPoint(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID pickupPointId,
            @Valid @RequestBody UpsertPickupPointRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.updatePickupPoint(principal, pickupPointId, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/colleges/{collegeId}/slots")
    public DeliverySlotView createDeliverySlot(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody UpsertDeliverySlotRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.createDeliverySlot(principal, request, httpRequest.getRemoteAddr());
    }

    @PutMapping("/colleges/{collegeId}/slots/{slotId}")
    public DeliverySlotView updateDeliverySlot(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID slotId,
            @Valid @RequestBody UpsertDeliverySlotRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.updateDeliverySlot(principal, slotId, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/colleges/{collegeId}/orders/{orderId}/status")
    public CampusOrderView updateCampusOrderStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID orderId,
            @Valid @RequestBody UpdateCampusOrderStatusRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusOrderingService.updateOrderStatusByCollegeAdmin(principal, orderId, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/campus-pool/analytics")
    public CollegePoolAnalyticsResponse myCollegePoolAnalytics(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        UUID assigned = requireAssignedCollege(principal);
        return campusPoolService.getCollegePoolAnalytics(principal, assigned, date);
    }

    @GetMapping("/colleges/{collegeId}/campus-pool/analytics")
    public CollegePoolAnalyticsResponse collegePoolAnalytics(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        enforceCollegeAccess(principal, collegeId);
        return campusPoolService.getCollegePoolAnalytics(principal, collegeId, date);
    }

    @GetMapping("/colleges/{collegeId}/benefits")
    public AdminBenefitsOverviewResponse listCollegeBenefits(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return campusBenefitsService.getCollegeAdminBenefitsOverview(principal, collegeId);
    }

    @PostMapping("/colleges/{collegeId}/benefits")
    public BenefitOfferView createCollegeBenefit(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody UpsertBenefitOfferRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusBenefitsService.createCollegeBenefit(principal, collegeId, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/colleges/{collegeId}/benefits/{offerId}/status")
    public BenefitOfferView updateCollegeBenefitStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID offerId,
            @Valid @RequestBody UpdateBenefitStatusRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return campusBenefitsService.updateCollegeBenefitStatus(
                principal, collegeId, offerId, request, httpRequest.getRemoteAddr());
    }

    // -------------------------------------------------------------------------
    // Phase 8: College Admin Flexible Off-Slot Operations & Separate Batches
    // -------------------------------------------------------------------------

    @GetMapping("/colleges/{collegeId}/flexible-off-slot/overview")
    public CollegeFlexibleOffSlotOverviewResponse flexibleOffSlotOverview(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        enforceCollegeAccess(principal, collegeId);
        return flexibleOffSlotService.getCollegeAdminOverview(principal, collegeId, date);
    }

    @PostMapping("/colleges/{collegeId}/flexible-off-slot/requests/{requestId}/review")
    public AdminFlexibleOffSlotRequestView reviewFlexibleOffSlotRequest(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID requestId,
            @Valid @RequestBody ReviewFlexibleOffSlotRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return flexibleOffSlotService.reviewRequest(principal, collegeId, requestId, request, httpRequest.getRemoteAddr());
    }

    @PostMapping("/colleges/{collegeId}/flexible-off-slot/batches")
    public FlexibleDeliveryBatchView createFlexibleBatch(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody CreateFlexibleBatchRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return flexibleOffSlotService.createFlexibleBatch(principal, collegeId, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/colleges/{collegeId}/flexible-off-slot/batches/{batchId}/status")
    public FlexibleDeliveryBatchView updateFlexibleBatchStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID batchId,
            @Valid @RequestBody UpdateBatchStatusRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return flexibleOffSlotService.updateFlexibleBatchStatus(
                principal, collegeId, batchId, request.status(), request.operationalNote(), httpRequest.getRemoteAddr());
    }

    @PostMapping("/colleges/{collegeId}/flexible-off-slot/requests/{requestId}/mark-completed")
    public AdminFlexibleOffSlotRequestView markFlexibleRequestCompleted(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @PathVariable UUID requestId,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        String note = body != null ? body.get("note") : null;
        return flexibleOffSlotService.markRequestCompleted(
                principal, collegeId, requestId, note, httpRequest.getRemoteAddr());
    }

    // -------------------------------------------------------------------------
    // Phase 10 / 11: QR Campus Pickup Scanner, Announcements & Outbox Inspection
    // -------------------------------------------------------------------------

    @PostMapping("/colleges/{collegeId}/pickup/verify-qr")
    public VerifyPickupQrResponse verifyPickupQr(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody VerifyPickupQrRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        return pickupQrService.verifyAndCollectOrder(principal, collegeId, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/colleges/{collegeId}/pickup/history")
    public List<PickupVerificationHistoryView> listPickupVerificationHistory(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return pickupQrService.listCollegePickupHistory(collegeId);
    }

    @GetMapping("/colleges/{collegeId}/notifications/outbox")
    public AdminNotificationsOverviewResponse collegeOutboxOverview(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return notificationService.getCollegeOutboxOverview(collegeId);
    }

    @PostMapping("/colleges/{collegeId}/notifications/outbox/retry")
    public Map<String, Object> retryCollegeOutbox(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        int retried = notificationService.retryCollegeFailedOutbox(collegeId);
        return Map.of("retriedCount", retried);
    }

    @PostMapping("/colleges/{collegeId}/notifications/announcements")
    public Map<String, Object> publishCampusAnnouncement(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody PublishCampusAnnouncementRequest request,
            HttpServletRequest httpRequest) {
        enforceCollegeAccess(principal, collegeId);
        int queued = notificationService.publishCampusAnnouncement(principal, collegeId, request);
        auditService.record(principal.userId(), "CAMPUS_ANNOUNCEMENT_PUBLISHED", principal.email(),
                httpRequest.getRemoteAddr(), "College=" + collegeId + ", recipients=" + queued);
        return Map.of("recipientsNotified", queued);
    }

    private CollegeAdminDashboardResponse buildDashboard(UUID collegeId) {
        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "Assigned college was not found"));
        List<UserProfile> students = userRepository
                .findAllByCollegeIdAndRoleOrderByCreatedAtDesc(collegeId, UserRole.STUDENT)
                .stream()
                .map(UserProfile::from)
                .toList();
        long verifiedCount = students.stream().filter(UserProfile::collegeVerified).count();
        return new CollegeAdminDashboardResponse(
                CollegeSummary.from(college),
                students.size(),
                verifiedCount,
                students);
    }

    private UUID requireAssignedCollege(WolfyPrincipal principal) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_COLLEGE_ASSIGNED", "No college is assigned to this administrator account");
        }
        return principal.collegeId();
    }

    private void enforceCollegeAccess(WolfyPrincipal principal, UUID collegeId) {
        UUID assigned = requireAssignedCollege(principal);
        if (!assigned.equals(collegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "College administrators can only access their assigned college");
        }
    }

    public record CollegeAdminDashboardResponse(
            CollegeSummary college,
            long totalStudents,
            long collegeVerifiedStudents,
            List<UserProfile> students
    ) {
    }
}

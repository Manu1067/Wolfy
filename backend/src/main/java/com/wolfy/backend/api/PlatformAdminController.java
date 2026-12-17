package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.AuthResponses.CollegeSummary;
import com.wolfy.backend.api.dto.AuthResponses.UserProfile;
import com.wolfy.backend.api.dto.CampusBenefitDtos.AdminBenefitsOverviewResponse;
import com.wolfy.backend.api.dto.CampusBenefitDtos.BenefitOfferView;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpdateBenefitStatusRequest;
import com.wolfy.backend.api.dto.CampusBenefitDtos.UpsertBenefitOfferRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PlatformOrderingConfigView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpdatePlatformOrderingConfigRequest;
import com.wolfy.backend.api.dto.CampusPoolDtos.PlatformPoolAnalyticsResponse;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.AdminNotificationsOverviewResponse;
import com.wolfy.backend.api.dto.PortalRequests.UpdateCollegeStatusRequest;
import com.wolfy.backend.api.dto.PortalRequests.UpdateUserStatusRequest;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.AuthAuditEvent;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.AuthAuditEventRepository;
import com.wolfy.backend.repository.CampusDeliveryBatchRepository;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.repository.UserSessionRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.AuthAuditService;
import com.wolfy.backend.service.AuthService;
import com.wolfy.backend.service.CampusBenefitsService;
import com.wolfy.backend.service.CampusNotificationService;
import com.wolfy.backend.service.CampusOrderingService;
import com.wolfy.backend.service.CampusPoolService;
import com.wolfy.backend.service.CollegeRegistrationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/platform-admin")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformAdminController {

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final AuthAuditEventRepository auditEventRepository;
    private final AuthService authService;
    private final AuthAuditService auditService;
    private final CollegeRegistrationService collegeRegistrationService;
    private final CampusOrderingService campusOrderingService;
    private final CampusPoolService campusPoolService;
    private final CampusBenefitsService campusBenefitsService;
    private final CampusNotificationService notificationService;
    private final CampusOrderRepository campusOrderRepository;
    private final CampusDeliveryBatchRepository deliveryBatchRepository;
    private final UserSessionRepository sessionRepository;

    public PlatformAdminController(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            AuthAuditEventRepository auditEventRepository,
            AuthService authService,
            AuthAuditService auditService,
            CollegeRegistrationService collegeRegistrationService,
            CampusOrderingService campusOrderingService,
            CampusPoolService campusPoolService,
            CampusBenefitsService campusBenefitsService,
            CampusNotificationService notificationService,
            CampusOrderRepository campusOrderRepository,
            CampusDeliveryBatchRepository deliveryBatchRepository,
            UserSessionRepository sessionRepository) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.auditEventRepository = auditEventRepository;
        this.authService = authService;
        this.auditService = auditService;
        this.collegeRegistrationService = collegeRegistrationService;
        this.campusOrderingService = campusOrderingService;
        this.campusPoolService = campusPoolService;
        this.campusBenefitsService = campusBenefitsService;
        this.notificationService = notificationService;
        this.campusOrderRepository = campusOrderRepository;
        this.deliveryBatchRepository = deliveryBatchRepository;
        this.sessionRepository = sessionRepository;
    }

    @GetMapping("/dashboard")
    @Transactional(readOnly = true)
    public PlatformDashboardResponse dashboard() {
        List<CollegeSummary> colleges = collegeRepository.findAllByOrderByNameAsc()
                .stream()
                .map(CollegeSummary::from)
                .toList();
        List<UserProfile> users = userRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(UserProfile::from)
                .toList();
        List<AuditEventView> recentEvents = auditEventRepository.findTop25ByOrderByCreatedAtDesc()
                .stream()
                .map(AuditEventView::from)
                .toList();

        return new PlatformDashboardResponse(
                colleges.size(),
                userRepository.countByRole(UserRole.STUDENT),
                userRepository.countByRole(UserRole.COLLEGE_ADMIN),
                userRepository.countByRole(UserRole.PLATFORM_ADMIN),
                colleges,
                users,
                recentEvents
        );
    }

    @GetMapping("/colleges")
    @Transactional(readOnly = true)
    public List<CollegeSummary> listColleges() {
        return collegeRepository.findAllByOrderByNameAsc()
                .stream()
                .map(CollegeSummary::from)
                .toList();
    }

    @PatchMapping("/colleges/{collegeId}/status")
    @Transactional
    public CollegeSummary updateCollegeStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody UpdateCollegeStatusRequest request,
            HttpServletRequest httpRequest) {
        if (request.onboardingStatus() == null && request.serviceabilityStatus() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_STATUS_PROVIDED", "Provide onboardingStatus or serviceabilityStatus");
        }

        if (request.onboardingStatus() != null) {
            collegeRegistrationService.transitionCollegeStatus(
                    principal,
                    collegeId,
                    request.onboardingStatus(),
                    "STATUS_UPDATED",
                    "College registration status updated to " + request.onboardingStatus(),
                    httpRequest.getRemoteAddr());
        }

        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College was not found"));

        if (request.serviceabilityStatus() != null) {
            CollegeServiceabilityStatus previousServiceability = college.getServiceabilityStatus();
            college.setServiceabilityStatus(request.serviceabilityStatus());
            college = collegeRepository.save(college);
            User admin = userRepository.findById(principal.userId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Administrator not found"));
            collegeRegistrationService.recordServiceabilityUpdate(
                    admin, college, previousServiceability, request.serviceabilityStatus(), httpRequest.getRemoteAddr());
        }

        return CollegeSummary.from(college);
    }

    @GetMapping("/users")
    @Transactional(readOnly = true)
    public List<UserProfile> listUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(UserProfile::from)
                .toList();
    }

    @PatchMapping("/users/{userId}/status")
    @Transactional
    public UserProfile updateUserStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            HttpServletRequest httpRequest) {
        if (userId.equals(principal.userId()) && request.accountStatus() == AccountStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CANNOT_SUSPEND_SELF", "Platform administrators cannot suspend their own active account");
        }

        User user = userRepository.findWithCollegeById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User was not found"));

        user.setAccountStatus(request.accountStatus());
        user = userRepository.save(user);

        if (request.accountStatus() == AccountStatus.SUSPENDED) {
            authService.revokeAllUserSessions(user.getId(), Instant.now(), "ACCOUNT_SUSPENDED");
        }

        auditService.record(
                principal.userId(),
                "USER_STATUS_UPDATED",
                principal.email(),
                httpRequest.getRemoteAddr(),
                "TargetUser=" + user.getId() + ", status=" + user.getAccountStatus());
        return UserProfile.from(user);
    }

    @GetMapping("/ordering-config")
    public PlatformOrderingConfigView getOrderingConfig() {
        return campusOrderingService.getPlatformConfig();
    }

    @PutMapping("/ordering-config")
    public PlatformOrderingConfigView updateOrderingConfig(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody UpdatePlatformOrderingConfigRequest request,
            HttpServletRequest httpRequest) {
        return campusOrderingService.updatePlatformConfig(principal, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/campus-pool/analytics")
    public PlatformPoolAnalyticsResponse getPlatformPoolAnalytics() {
        return campusPoolService.getPlatformPoolAnalytics();
    }

    @GetMapping("/benefits")
    public AdminBenefitsOverviewResponse getPlatformBenefits() {
        return campusBenefitsService.getPlatformAdminBenefitsOverview();
    }

    @PostMapping("/benefits")
    public BenefitOfferView createPlatformBenefit(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody UpsertBenefitOfferRequest request,
            HttpServletRequest httpRequest) {
        return campusBenefitsService.createPlatformBenefit(principal, request, httpRequest.getRemoteAddr());
    }

    @PatchMapping("/benefits/{offerId}/status")
    public BenefitOfferView updatePlatformBenefitStatus(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID offerId,
            @Valid @RequestBody UpdateBenefitStatusRequest request,
            HttpServletRequest httpRequest) {
        return campusBenefitsService.updatePlatformBenefitStatus(principal, offerId, request, httpRequest.getRemoteAddr());
    }

    // -------------------------------------------------------------------------
    // Phase 11: Platform Governance Overview, Role Management, Sessions & Outbox
    // -------------------------------------------------------------------------

    @GetMapping("/governance/overview")
    @Transactional(readOnly = true)
    public PlatformGovernanceOverviewResponse governanceOverview() {
        List<College> allColleges = collegeRepository.findAllByOrderByNameAsc();
        long pending = allColleges.stream()
                .filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.PENDING_REVIEW
                        || c.getOnboardingStatus() == CollegeOnboardingStatus.NEEDS_MORE_INFORMATION)
                .count();
        long verifiedColleges = allColleges.stream()
                .filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.VERIFIED)
                .count();
        long suspendedColleges = allColleges.stream()
                .filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.SUSPENDED)
                .count();
        long unserviced = allColleges.stream()
                .filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.UNSERVICED)
                .count();
        long pendingSwiggy = allColleges.stream()
                .filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.PENDING_SWIGGY_REVIEW)
                .count();
        long serviceable = allColleges.stream()
                .filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.SERVICEABLE)
                .count();

        List<User> allUsers = userRepository.findAllByOrderByCreatedAtDesc();
        long registeredStudents = allUsers.stream().filter(u -> u.getRole() == UserRole.STUDENT).count();
        long verifiedStudents = allUsers.stream()
                .filter(u -> u.getRole() == UserRole.STUDENT && u.isCollegeVerified())
                .count();

        long confirmedOrders = campusOrderRepository.findAll().stream()
                .filter(o -> o.getStatus() != CampusOrderStatus.CANCELLED)
                .count();
        long deliveredOrders = campusOrderRepository.findAll().stream()
                .filter(o -> o.getStatus() == CampusOrderStatus.DELIVERED)
                .count();

        EnumSet<CampusDeliveryBatchStatus> activeBatchStates = EnumSet.of(
                CampusDeliveryBatchStatus.PLANNED,
                CampusDeliveryBatchStatus.PREPARING,
                CampusDeliveryBatchStatus.READY_FOR_DISPATCH,
                CampusDeliveryBatchStatus.DISPATCHED,
                CampusDeliveryBatchStatus.ARRIVED_AT_CAMPUS);
        long activeBatches = deliveryBatchRepository.findAll().stream()
                .filter(b -> activeBatchStates.contains(b.getStatus()))
                .count();

        return new PlatformGovernanceOverviewResponse(
                allColleges.size(),
                pending,
                verifiedColleges,
                suspendedColleges,
                unserviced,
                pendingSwiggy,
                serviceable,
                registeredStudents,
                verifiedStudents,
                confirmedOrders,
                deliveredOrders,
                activeBatches
        );
    }

    public record UpdateUserRoleRequest(@NotNull UserRole role, UUID collegeId) {
    }

    @PatchMapping("/users/{userId}/role")
    @Transactional
    public UserProfile updateUserRole(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserRoleRequest request,
            HttpServletRequest httpRequest) {
        if (userId.equals(principal.userId()) && request.role() != UserRole.PLATFORM_ADMIN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CANNOT_DEMOTE_SELF",
                    "Platform administrators cannot remove their own PLATFORM_ADMIN role");
        }
        User user = userRepository.findWithCollegeById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found"));
        if (request.role() == UserRole.COLLEGE_ADMIN || request.role() == UserRole.STUDENT) {
            College targetCollege = request.collegeId() != null
                    ? collegeRepository.findById(request.collegeId())
                            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"))
                    : user.getCollege();
            if (targetCollege == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_REQUIRED_FOR_ROLE",
                        "Assigning STUDENT or COLLEGE_ADMIN requires a valid collegeId");
            }
            user.setCollege(targetCollege);
        }
        UserRole prev = user.getRole();
        user.setRole(request.role());
        User saved = userRepository.save(user);
        auditService.record(principal.userId(), "USER_ROLE_UPDATED", principal.email(), httpRequest.getRemoteAddr(),
                "TargetUser=" + saved.getId() + ", " + prev + " -> " + saved.getRole());
        return UserProfile.from(saved);
    }

    public record SanitizedUserSessionView(
            UUID id,
            String deviceLabel,
            String maskedIpAddress,
            Instant lastUsedAt,
            Instant expiresAt,
            Instant createdAt
    ) {
    }

    @GetMapping("/users/{userId}/sessions")
    @Transactional(readOnly = true)
    public List<SanitizedUserSessionView> inspectUserActiveSessions(@PathVariable UUID userId) {
        return sessionRepository
                .findAllByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(userId, Instant.now())
                .stream()
                .map(s -> new SanitizedUserSessionView(
                        s.getId(),
                        s.getDeviceLabel(),
                        maskIp(s.getIpAddress()),
                        s.getLastUsedAt(),
                        s.getExpiresAt(),
                        s.getCreatedAt()))
                .toList();
    }

    @GetMapping("/notifications/outbox")
    public AdminNotificationsOverviewResponse getPlatformNotificationsOutbox() {
        return notificationService.getPlatformOutboxOverview();
    }

    private String maskIp(String ip) {
        if (ip == null || ip.isBlank()) return "—";
        int lastDot = ip.lastIndexOf('.');
        return lastDot > 0 ? ip.substring(0, lastDot) + ".***" : "***";
    }

    public record PlatformGovernanceOverviewResponse(
            long totalColleges,
            long pendingColleges,
            long verifiedColleges,
            long suspendedColleges,
            long unservicedColleges,
            long pendingSwiggyReviewColleges,
            long serviceableColleges,
            long registeredStudents,
            long verifiedStudents,
            long confirmedCampusOrders,
            long deliveredCampusOrders,
            long activeDeliveryBatches
    ) {
    }

    public record AuditEventView(
            UUID id,
            UUID userId,
            String eventType,
            String actorEmail,
            String ipAddress,
            String details,
            Instant createdAt
    ) {
        public static AuditEventView from(AuthAuditEvent event) {
            return new AuditEventView(
                    event.getId(),
                    event.getUserId(),
                    event.getEventType(),
                    event.getActorEmail(),
                    event.getIpAddress(),
                    event.getDetails(),
                    event.getCreatedAt()
            );
        }
    }

    public record PlatformDashboardResponse(
            long totalColleges,
            long totalStudents,
            long totalCollegeAdmins,
            long totalPlatformAdmins,
            List<CollegeSummary> colleges,
            List<UserProfile> users,
            List<AuditEventView> recentAuditEvents
    ) {
    }
}

package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.AuthResponses.CollegeSummary;
import com.wolfy.backend.api.dto.AuthResponses.UserProfile;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CollegeOrderingOverviewResponse;
import com.wolfy.backend.api.dto.CampusOrderingDtos.DeliverySlotView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.PickupPointView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpdateCampusOrderStatusRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertDeliverySlotRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.UpsertPickupPointRequest;
import com.wolfy.backend.api.dto.PortalRequests.UpdateStudentVerificationRequest;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.AuthAuditService;
import com.wolfy.backend.service.CampusOrderingService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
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
@RequestMapping("/api/v1/college-admin")
@PreAuthorize("hasRole('COLLEGE_ADMIN')")
public class CollegeAdminController {

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final AuthAuditService auditService;
    private final CampusOrderingService campusOrderingService;

    public CollegeAdminController(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            AuthAuditService auditService,
            CampusOrderingService campusOrderingService) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.campusOrderingService = campusOrderingService;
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
            @PathVariable UUID collegeId) {
        enforceCollegeAccess(principal, collegeId);
        return userRepository.findAllByCollegeIdAndRoleOrderByCreatedAtDesc(collegeId, UserRole.STUDENT)
                .stream()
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

        student.setCollegeVerified(Boolean.TRUE.equals(request.collegeVerified()));
        student = userRepository.save(student);
        auditService.record(
                principal.userId(),
                "STUDENT_COLLEGE_VERIFICATION_UPDATED",
                principal.email(),
                httpRequest.getRemoteAddr(),
                "Student=" + student.getId() + ", verified=" + student.isCollegeVerified());
        return UserProfile.from(student);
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

package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.CollegeDtos.AdminCollegeListResponse;
import com.wolfy.backend.api.dto.CollegeDtos.ApproveCollegeRequest;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeApplicationDetail;
import com.wolfy.backend.api.dto.CollegeDtos.RejectCollegeRequest;
import com.wolfy.backend.api.dto.CollegeDtos.RequestCollegeInfoRequest;
import com.wolfy.backend.api.dto.CollegeDtos.VerificationHistoryItem;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CollegeRegistrationService;
import jakarta.servlet.http.HttpServletRequest;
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

@RestController
@RequestMapping("/api/v1/admin/colleges")
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class PlatformAdminCollegeController {

    private final CollegeRegistrationService collegeRegistrationService;

    public PlatformAdminCollegeController(CollegeRegistrationService collegeRegistrationService) {
        this.collegeRegistrationService = collegeRegistrationService;
    }

    @GetMapping
    public AdminCollegeListResponse listColleges(
            @RequestParam(required = false) CollegeOnboardingStatus status,
            @RequestParam(name = "q", required = false) String query) {
        return collegeRegistrationService.listCollegesForAdmin(status, query);
    }

    @GetMapping("/{collegeId}")
    public CollegeApplicationDetail getCollege(@PathVariable UUID collegeId) {
        return collegeRegistrationService.getCollegeDetailForAdmin(collegeId);
    }

    @PostMapping("/{collegeId}/approve")
    public CollegeApplicationDetail approveCollege(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody(required = false) ApproveCollegeRequest request,
            HttpServletRequest httpRequest) {
        String comments = request != null ? request.comments() : null;
        return collegeRegistrationService.approveCollege(principal, collegeId, comments, httpRequest.getRemoteAddr());
    }

    @PostMapping("/{collegeId}/reject")
    public CollegeApplicationDetail rejectCollege(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody RejectCollegeRequest request,
            HttpServletRequest httpRequest) {
        return collegeRegistrationService.rejectCollege(
                principal, collegeId, request.reason(), httpRequest.getRemoteAddr());
    }

    @PostMapping("/{collegeId}/request-information")
    public CollegeApplicationDetail requestMoreInformation(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID collegeId,
            @Valid @RequestBody RequestCollegeInfoRequest request,
            HttpServletRequest httpRequest) {
        return collegeRegistrationService.requestMoreInformation(
                principal, collegeId, request.comments(), httpRequest.getRemoteAddr());
    }

    @GetMapping("/{collegeId}/history")
    public List<VerificationHistoryItem> getCollegeHistory(@PathVariable UUID collegeId) {
        return collegeRegistrationService.getCollegeHistoryForAdmin(collegeId);
    }
}

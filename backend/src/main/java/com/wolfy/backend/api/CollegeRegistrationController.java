package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.CollegeDtos.CollegeApplicationDetail;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeRegistrationRequest;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeUpdateRequest;
import com.wolfy.backend.api.dto.CollegeDtos.VerificationHistoryItem;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CollegeRegistrationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/colleges")
@PreAuthorize("hasRole('COLLEGE_ADMIN')")
public class CollegeRegistrationController {

    private final CollegeRegistrationService collegeRegistrationService;

    public CollegeRegistrationController(CollegeRegistrationService collegeRegistrationService) {
        this.collegeRegistrationService = collegeRegistrationService;
    }

    @PostMapping("/register")
    public ResponseEntity<CollegeApplicationDetail> registerCollege(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CollegeRegistrationRequest request,
            HttpServletRequest httpRequest) {
        CollegeApplicationDetail created = collegeRegistrationService.submitCollegeRegistration(
                principal, request, httpRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/my-registration")
    public CollegeApplicationDetail myRegistration(@AuthenticationPrincipal WolfyPrincipal principal) {
        return collegeRegistrationService.getMyRegistration(principal);
    }

    @PutMapping("/my-registration")
    public CollegeApplicationDetail updateMyRegistration(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody CollegeUpdateRequest request,
            HttpServletRequest httpRequest) {
        return collegeRegistrationService.updateMyRegistration(
                principal, request, httpRequest.getRemoteAddr());
    }

    @GetMapping("/my-registration/history")
    public List<VerificationHistoryItem> myRegistrationHistory(@AuthenticationPrincipal WolfyPrincipal principal) {
        return collegeRegistrationService.getMyRegistrationHistory(principal);
    }
}

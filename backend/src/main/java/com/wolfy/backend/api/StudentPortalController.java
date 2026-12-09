package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.AuthResponses.UserProfile;
import com.wolfy.backend.api.dto.PortalRequests.UpdateStudentProfileRequest;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/students")
@PreAuthorize("hasRole('STUDENT')")
public class StudentPortalController {

    private final UserRepository userRepository;

    public StudentPortalController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me/profile")
    @Transactional(readOnly = true)
    public UserProfile myProfile(@AuthenticationPrincipal WolfyPrincipal principal) {
        User student = loadStudent(principal.userId());
        return UserProfile.from(student);
    }

    @GetMapping("/{studentId}/profile")
    @Transactional(readOnly = true)
    public UserProfile studentProfileById(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID studentId) {
        if (!studentId.equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Students can only access their own data");
        }
        return UserProfile.from(loadStudent(studentId));
    }

    @PatchMapping("/me/profile")
    @Transactional
    public UserProfile updateMyProfile(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody UpdateStudentProfileRequest request) {
        User student = loadStudent(principal.userId());
        student.setDisplayName(request.fullName().trim());
        student.setPhoneNumber(request.phoneNumber().trim());
        return UserProfile.from(userRepository.save(student));
    }

    private User loadStudent(UUID studentId) {
        return userRepository.findWithCollegeById(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "STUDENT_NOT_FOUND", "Student account was not found"));
    }
}

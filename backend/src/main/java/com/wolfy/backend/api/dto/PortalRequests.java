package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class PortalRequests {

    private PortalRequests() {
    }

    public record UpdateStudentProfileRequest(
            @NotBlank(message = "Full name is required")
            @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters")
            String fullName,

            @NotBlank(message = "Phone number is required")
            @Pattern(regexp = "^\\+?[0-9\\s-]{8,20}$", message = "Enter a valid phone number")
            String phoneNumber
    ) {
    }

    public record UpdateStudentVerificationRequest(
            @NotNull(message = "collegeVerified flag is required")
            Boolean collegeVerified,
            @Size(max = 500, message = "Verification note must be 500 characters or fewer")
            String reason
    ) {
    }

    public record UpdateCollegeStatusRequest(
            CollegeOnboardingStatus onboardingStatus,
            CollegeServiceabilityStatus serviceabilityStatus
    ) {
    }

    public record UpdateUserStatusRequest(
            @NotNull(message = "Account status is required")
            AccountStatus accountStatus
    ) {
    }
}

package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import java.time.Instant;
import java.util.UUID;

public final class AuthResponses {

    private AuthResponses() {
    }

    public record CollegeSummary(
            UUID id,
            String name,
            String campusCode,
            String city,
            String state,
            String deliveryPoint,
            CollegeOnboardingStatus onboardingStatus,
            CollegeServiceabilityStatus serviceabilityStatus
    ) {
        public static CollegeSummary from(com.wolfy.backend.domain.College college) {
            return new CollegeSummary(
                    college.getId(),
                    college.getName(),
                    college.getCampusCode(),
                    college.getCity(),
                    college.getState(),
                    college.getDeliveryPoint(),
                    college.getOnboardingStatus(),
                    college.getServiceabilityStatus()
            );
        }
    }

    public record UserProfile(
            UUID id,
            String email,
            String fullName,
            UserRole role,
            AccountStatus accountStatus,
            boolean emailVerified,
            boolean collegeVerified,
            String collegeVerificationNote,
            Instant collegeVerificationUpdatedAt,
            String phoneNumber,
            String studentIdCode,
            String adminDesignation,
            CollegeSummary college,
            Instant lastLoginAt,
            Instant createdAt
    ) {
        public static UserProfile from(User user) {
            return new UserProfile(
                    user.getId(),
                    user.getEmail(),
                    user.getDisplayName(),
                    user.getRole(),
                    user.getAccountStatus(),
                    user.isEmailVerified(),
                    user.isCollegeVerified(),
                    user.getCollegeVerificationNote(),
                    user.getCollegeVerificationUpdatedAt(),
                    user.getPhoneNumber(),
                    user.getStudentIdCode(),
                    user.getAdminDesignation(),
                    user.getCollege() != null ? CollegeSummary.from(user.getCollege()) : null,
                    user.getLastLoginAt(),
                    user.getCreatedAt()
            );
        }
    }

    public record RegistrationResponse(
            UserProfile user,
            boolean emailVerificationRequired,
            boolean emailDeliveryConfigured,
            String emailDeliveryStatus,
            String message
    ) {
    }

    public record AuthTokenResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInSeconds,
            UUID sessionId,
            UserProfile user
    ) {
    }

    public record ActionMessageResponse(
            String message,
            boolean emailDeliveryConfigured,
            String emailDeliveryStatus
    ) {
        public static ActionMessageResponse simple(String message) {
            return new ActionMessageResponse(message, false, "NOT_APPLICABLE");
        }
    }

    public record SessionView(
            UUID id,
            String deviceLabel,
            String userAgent,
            String ipAddress,
            Instant createdAt,
            Instant lastUsedAt,
            Instant expiresAt,
            boolean current
    ) {
    }
}

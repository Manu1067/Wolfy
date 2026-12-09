package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.CollegeVerificationHistory;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class CollegeDtos {

    private CollegeDtos() {
    }

    public record CollegeRegistrationRequest(
            @NotBlank(message = "Official college name is required")
            @Size(min = 3, max = 160, message = "College name must be between 3 and 160 characters")
            String collegeName,

            @NotBlank(message = "Campus code is required")
            @Pattern(regexp = "^[A-Za-z0-9-]{3,32}$", message = "Campus code must be 3-32 alphanumeric or hyphen characters")
            String campusCode,

            @NotBlank(message = "College email domain is required")
            @Pattern(regexp = "^[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$", message = "Enter a valid college email domain (e.g., iiitt.ac.in)")
            @Size(max = 120, message = "Email domain must be under 120 characters")
            String officialEmailDomain,

            @NotBlank(message = "Official contact email is required")
            @Email(message = "Enter a valid official contact email")
            @Size(max = 254, message = "Contact email is too long")
            String officialContactEmail,

            @NotBlank(message = "Contact phone number is required")
            @Pattern(regexp = "^\\+?[0-9\\s-]{8,20}$", message = "Enter a valid phone number")
            String contactPhone,

            @NotBlank(message = "Complete college address is required")
            @Size(min = 5, max = 300, message = "Address must be between 5 and 300 characters")
            String addressLine,

            @NotBlank(message = "City is required")
            @Size(max = 120, message = "City must be under 120 characters")
            String city,

            @NotBlank(message = "State is required")
            @Size(max = 120, message = "State must be under 120 characters")
            String state,

            @NotBlank(message = "PIN code is required")
            @Pattern(regexp = "^[A-Za-z0-9\\s-]{4,16}$", message = "Enter a valid PIN or postal code")
            String pinCode,

            @NotBlank(message = "Country is required")
            @Size(max = 100, message = "Country must be under 100 characters")
            String country,

            @NotBlank(message = "College website is required")
            @Pattern(regexp = "^https?://.+", message = "Website URL must start with http:// or https://")
            @Size(max = 255, message = "Website URL must be under 255 characters")
            String websiteUrl,

            @NotBlank(message = "College type is required")
            @Size(max = 80, message = "College type must be under 80 characters")
            String collegeType,

            @NotBlank(message = "Institution affiliation or recognition details are required")
            @Size(min = 3, max = 300, message = "Affiliation details must be between 3 and 300 characters")
            String affiliationDetails,

            @NotBlank(message = "Campus delivery point is required")
            @Size(max = 200, message = "Delivery point must be under 200 characters")
            String deliveryPoint,

            @NotBlank(message = "Administrator name is required")
            @Size(min = 2, max = 120, message = "Administrator name must be between 2 and 120 characters")
            String adminContactName,

            @Size(max = 120, message = "Administrator designation must be under 120 characters")
            String adminDesignation
    ) {
    }

    public record CollegeUpdateRequest(
            @NotBlank(message = "Official college name is required")
            @Size(min = 3, max = 160, message = "College name must be between 3 and 160 characters")
            String collegeName,

            @NotBlank(message = "College email domain is required")
            @Pattern(regexp = "^[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$", message = "Enter a valid college email domain")
            @Size(max = 120, message = "Email domain must be under 120 characters")
            String officialEmailDomain,

            @NotBlank(message = "Official contact email is required")
            @Email(message = "Enter a valid official contact email")
            @Size(max = 254, message = "Contact email is too long")
            String officialContactEmail,

            @NotBlank(message = "Contact phone number is required")
            @Pattern(regexp = "^\\+?[0-9\\s-]{8,20}$", message = "Enter a valid phone number")
            String contactPhone,

            @NotBlank(message = "Complete college address is required")
            @Size(min = 5, max = 300, message = "Address must be between 5 and 300 characters")
            String addressLine,

            @NotBlank(message = "City is required")
            @Size(max = 120, message = "City must be under 120 characters")
            String city,

            @NotBlank(message = "State is required")
            @Size(max = 120, message = "State must be under 120 characters")
            String state,

            @NotBlank(message = "PIN code is required")
            @Pattern(regexp = "^[A-Za-z0-9\\s-]{4,16}$", message = "Enter a valid PIN or postal code")
            String pinCode,

            @NotBlank(message = "Country is required")
            @Size(max = 100, message = "Country must be under 100 characters")
            String country,

            @NotBlank(message = "College website is required")
            @Pattern(regexp = "^https?://.+", message = "Website URL must start with http:// or https://")
            @Size(max = 255, message = "Website URL must be under 255 characters")
            String websiteUrl,

            @NotBlank(message = "College type is required")
            @Size(max = 80, message = "College type must be under 80 characters")
            String collegeType,

            @NotBlank(message = "Institution affiliation or recognition details are required")
            @Size(min = 3, max = 300, message = "Affiliation details must be between 3 and 300 characters")
            String affiliationDetails,

            @NotBlank(message = "Campus delivery point is required")
            @Size(max = 200, message = "Delivery point must be under 200 characters")
            String deliveryPoint,

            @NotBlank(message = "Administrator name is required")
            @Size(min = 2, max = 120, message = "Administrator name must be between 2 and 120 characters")
            String adminContactName,

            @Size(max = 120, message = "Administrator designation must be under 120 characters")
            String adminDesignation,

            boolean resubmit,

            @Size(max = 1000, message = "Resubmission notes must be under 1000 characters")
            String resubmissionNotes
    ) {
    }

    public record ApproveCollegeRequest(
            @Size(max = 1000, message = "Comments must be under 1000 characters")
            String comments
    ) {
    }

    public record RejectCollegeRequest(
            @NotBlank(message = "A rejection reason is mandatory")
            @Size(min = 5, max = 1000, message = "Rejection reason must be between 5 and 1000 characters")
            String reason
    ) {
    }

    public record RequestCollegeInfoRequest(
            @NotBlank(message = "Please specify what additional information is required")
            @Size(min = 5, max = 1000, message = "Comments must be between 5 and 1000 characters")
            String comments
    ) {
    }

    public record VerificationHistoryItem(
            UUID id,
            UUID collegeId,
            UUID actorUserId,
            String actorName,
            String actorEmail,
            String actorRole,
            String action,
            CollegeOnboardingStatus previousStatus,
            CollegeOnboardingStatus newStatus,
            String comments,
            Instant createdAt
    ) {
        public static VerificationHistoryItem from(CollegeVerificationHistory history) {
            return new VerificationHistoryItem(
                    history.getId(),
                    history.getCollegeId(),
                    history.getActorUserId(),
                    history.getActorName(),
                    history.getActorEmail(),
                    history.getActorRole(),
                    history.getAction(),
                    history.getPreviousStatus(),
                    history.getNewStatus(),
                    history.getComments(),
                    history.getCreatedAt()
            );
        }
    }

    public record CollegeApplicationDetail(
            UUID id,
            String collegeName,
            String campusCode,
            String officialEmailDomain,
            String officialContactEmail,
            String contactPhone,
            String addressLine,
            String city,
            String state,
            String pinCode,
            String country,
            String websiteUrl,
            String collegeType,
            String affiliationDetails,
            String deliveryPoint,
            String adminContactName,
            String adminDesignation,
            CollegeOnboardingStatus registrationStatus,
            CollegeServiceabilityStatus serviceabilityStatus,
            String latestFeedback,
            int resubmissionCount,
            Instant submittedAt,
            Instant reviewedAt,
            UUID reviewedBy,
            Instant createdAt,
            Instant updatedAt,
            List<VerificationHistoryItem> history
    ) {
        public static CollegeApplicationDetail from(College college, List<CollegeVerificationHistory> historyRows) {
            return new CollegeApplicationDetail(
                    college.getId(),
                    college.getName(),
                    college.getCampusCode(),
                    college.getOfficialEmailDomain(),
                    college.getContactEmail(),
                    college.getContactPhone(),
                    college.getAddressLine(),
                    college.getCity(),
                    college.getState(),
                    college.getPinCode(),
                    college.getCountry(),
                    college.getWebsiteUrl(),
                    college.getCollegeType(),
                    college.getAffiliationDetails(),
                    college.getDeliveryPoint(),
                    college.getAdminContactName(),
                    college.getAdminDesignation(),
                    college.getOnboardingStatus(),
                    college.getServiceabilityStatus(),
                    college.getLatestFeedback(),
                    college.getResubmissionCount(),
                    college.getSubmittedAt(),
                    college.getReviewedAt(),
                    college.getReviewedBy(),
                    college.getCreatedAt(),
                    college.getUpdatedAt(),
                    historyRows.stream().map(VerificationHistoryItem::from).toList()
            );
        }
    }

    public record RegistrationStatistics(
            long totalColleges,
            long pendingReview,
            long verified,
            long needsMoreInformation,
            long rejected,
            long swiggyServiceable,
            long swiggyUnserviced
    ) {
    }

    public record AdminCollegeListResponse(
            RegistrationStatistics statistics,
            List<CollegeApplicationDetail> colleges
    ) {
    }
}

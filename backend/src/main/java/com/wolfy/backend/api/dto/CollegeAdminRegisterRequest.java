package com.wolfy.backend.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CollegeAdminRegisterRequest(
        @NotBlank(message = "Administrator name is required")
        @Size(min = 2, max = 120, message = "Name must be between 2 and 120 characters")
        String name,

        @NotBlank(message = "Official email is required")
        @Email(message = "Enter a valid official email address")
        @Size(max = 254, message = "Email address is too long")
        String officialEmail,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 72, message = "Password must be between 8 and 72 characters")
        String password,

        @NotBlank(message = "Contact phone number is required")
        @Pattern(regexp = "^\\+?[0-9\\s-]{8,20}$", message = "Enter a valid phone number")
        String phoneNumber,

        @Size(max = 120, message = "Designation must be under 120 characters")
        String designation,

        @NotBlank(message = "College name is required")
        @Size(min = 3, max = 160, message = "College name must be between 3 and 160 characters")
        String collegeName,

        @NotBlank(message = "Campus code is required")
        @Pattern(regexp = "^[A-Za-z0-9-]{3,32}$", message = "Campus code must be 3-32 alphanumeric or hyphen characters")
        String campusCode,

        @NotBlank(message = "City is required")
        @Size(max = 120, message = "City must be under 120 characters")
        String city,

        @NotBlank(message = "State is required")
        @Size(max = 120, message = "State must be under 120 characters")
        String state,

        @NotBlank(message = "Campus delivery point is required")
        @Size(max = 200, message = "Delivery point must be under 200 characters")
        String deliveryPoint,

        @Size(max = 120, message = "Official email domain must be under 120 characters")
        String officialEmailDomain,

        @Size(max = 300, message = "Address must be under 300 characters")
        String addressLine,

        @Size(max = 16, message = "PIN code must be under 16 characters")
        String pinCode,

        @Size(max = 100, message = "Country must be under 100 characters")
        String country,

        @Size(max = 255, message = "Website URL must be under 255 characters")
        String websiteUrl,

        @Size(max = 80, message = "College type must be under 80 characters")
        String collegeType,

        @Size(max = 300, message = "Affiliation details must be under 300 characters")
        String affiliationDetails
) {
}

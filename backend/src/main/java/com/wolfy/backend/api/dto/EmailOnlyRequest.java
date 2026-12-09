package com.wolfy.backend.api.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record EmailOnlyRequest(
        @NotBlank(message = "Email address is required")
        @Email(message = "Enter a valid email address")
        String email
) {
}

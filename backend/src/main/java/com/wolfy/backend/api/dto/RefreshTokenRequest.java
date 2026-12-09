package com.wolfy.backend.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RefreshTokenRequest(
        @NotBlank(message = "Refresh token is required")
        String refreshToken,

        @Size(max = 160, message = "Device label is too long")
        String deviceLabel
) {
}

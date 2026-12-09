package com.wolfy.backend.security;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.UserRole;
import java.util.UUID;

public record WolfyPrincipal(
        UUID userId,
        String email,
        UserRole role,
        UUID collegeId,
        AccountStatus accountStatus,
        boolean emailVerified,
        UUID sessionId
) {
}

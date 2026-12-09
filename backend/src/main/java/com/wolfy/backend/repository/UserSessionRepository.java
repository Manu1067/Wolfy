package com.wolfy.backend.repository;

import com.wolfy.backend.domain.UserSession;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserSessionRepository extends JpaRepository<UserSession, UUID> {
    @EntityGraph(attributePaths = {"user", "user.college"})
    Optional<UserSession> findByRefreshTokenHash(String refreshTokenHash);

    @EntityGraph(attributePaths = "user")
    Optional<UserSession> findWithUserById(UUID id);

    List<UserSession> findAllByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(UUID userId, Instant now);

    List<UserSession> findAllByUserIdAndRevokedAtIsNull(UUID userId);

    List<UserSession> findAllByTokenFamilyIdAndRevokedAtIsNull(UUID tokenFamilyId);
}

package com.wolfy.backend.repository;

import com.wolfy.backend.domain.AuthTokenType;
import com.wolfy.backend.domain.AuthVerificationToken;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuthVerificationTokenRepository extends JpaRepository<AuthVerificationToken, UUID> {
    @EntityGraph(attributePaths = {"user", "user.college"})
    Optional<AuthVerificationToken> findByTokenHashAndTokenType(String tokenHash, AuthTokenType tokenType);

    List<AuthVerificationToken> findAllByUserIdAndTokenTypeAndConsumedAtIsNull(UUID userId, AuthTokenType tokenType);
}

package com.wolfy.backend.repository;

import com.wolfy.backend.domain.SwiggyOAuthState;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwiggyOAuthStateRepository extends JpaRepository<SwiggyOAuthState, UUID> {
    Optional<SwiggyOAuthState> findByStateToken(String stateToken);
}

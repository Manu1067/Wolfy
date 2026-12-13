package com.wolfy.backend.repository;

import com.wolfy.backend.domain.SwiggyUserConnection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwiggyUserConnectionRepository extends JpaRepository<SwiggyUserConnection, UUID> {
    Optional<SwiggyUserConnection> findByUserId(UUID userId);
}

package com.wolfy.backend.repository;

import com.wolfy.backend.domain.AuthAuditEvent;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuthAuditEventRepository extends JpaRepository<AuthAuditEvent, UUID> {
    List<AuthAuditEvent> findTop25ByOrderByCreatedAtDesc();
}

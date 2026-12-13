package com.wolfy.backend.repository;

import com.wolfy.backend.domain.SwiggyMcpAuditEvent;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SwiggyMcpAuditEventRepository extends JpaRepository<SwiggyMcpAuditEvent, UUID> {
    List<SwiggyMcpAuditEvent> findTop20ByUserIdOrderByCreatedAtDesc(UUID userId);
}

package com.wolfy.backend.service;

import com.wolfy.backend.domain.AuthAuditEvent;
import com.wolfy.backend.repository.AuthAuditEventRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class AuthAuditService {

    private final AuthAuditEventRepository auditEventRepository;

    public AuthAuditService(AuthAuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    public void record(UUID userId, String eventType, String actorEmail, String ipAddress, String details) {
        AuthAuditEvent event = new AuthAuditEvent();
        event.setUserId(userId);
        event.setEventType(eventType);
        event.setActorEmail(actorEmail);
        event.setIpAddress(ipAddress);
        event.setDetails(details != null && details.length() > 500 ? details.substring(0, 500) : details);
        auditEventRepository.save(event);
    }
}

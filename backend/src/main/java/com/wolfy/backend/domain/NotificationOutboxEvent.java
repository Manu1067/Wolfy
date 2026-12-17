package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notification_outbox_events")
public class NotificationOutboxEvent {

    @Id
    private UUID id;

    @Column(name = "dedup_key", nullable = false, unique = true, length = 180)
    private String dedupKey;

    @Column(name = "event_type", nullable = false, length = 64)
    private String eventType;

    @Column(name = "college_id")
    private UUID collegeId;

    @Column(name = "recipient_user_id")
    private UUID recipientUserId;

    @Column(name = "recipient_email", length = 254)
    private String recipientEmail;

    @Column(name = "template_key", nullable = false, length = 64)
    private String templateKey;

    @Column(nullable = false, length = 200)
    private String subject;

    @Column(name = "body_text", nullable = false, length = 4000)
    private String bodyText;

    @Column(name = "in_app_title", length = 180)
    private String inAppTitle;

    @Column(name = "in_app_message", length = 600)
    private String inAppMessage;

    @Enumerated(EnumType.STRING)
    @Column(name = "in_app_category", length = 48)
    private NotificationCategory inAppCategory;

    @Column(name = "related_order_id")
    private UUID relatedOrderId;

    @Column(name = "related_flexible_request_id")
    private UUID relatedFlexibleRequestId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private OutboxDeliveryStatus status = OutboxDeliveryStatus.PENDING;

    @Column(name = "attempt_count", nullable = false)
    private int attemptCount;

    @Column(name = "max_attempts", nullable = false)
    private int maxAttempts = 3;

    @Column(name = "next_attempt_at", nullable = false)
    private Instant nextAttemptAt;

    @Column(name = "last_attempt_at")
    private Instant lastAttemptAt;

    @Column(name = "last_error", length = 500)
    private String lastError;

    @Column(name = "email_provider", length = 32)
    private String emailProvider;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (nextAttemptAt == null) nextAttemptAt = now;
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getDedupKey() { return dedupKey; }
    public void setDedupKey(String dedupKey) { this.dedupKey = dedupKey; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public UUID getCollegeId() { return collegeId; }
    public void setCollegeId(UUID collegeId) { this.collegeId = collegeId; }
    public UUID getRecipientUserId() { return recipientUserId; }
    public void setRecipientUserId(UUID recipientUserId) { this.recipientUserId = recipientUserId; }
    public String getRecipientEmail() { return recipientEmail; }
    public void setRecipientEmail(String recipientEmail) { this.recipientEmail = recipientEmail; }
    public String getTemplateKey() { return templateKey; }
    public void setTemplateKey(String templateKey) { this.templateKey = templateKey; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public String getBodyText() { return bodyText; }
    public void setBodyText(String bodyText) { this.bodyText = bodyText; }
    public String getInAppTitle() { return inAppTitle; }
    public void setInAppTitle(String inAppTitle) { this.inAppTitle = inAppTitle; }
    public String getInAppMessage() { return inAppMessage; }
    public void setInAppMessage(String inAppMessage) { this.inAppMessage = inAppMessage; }
    public NotificationCategory getInAppCategory() { return inAppCategory; }
    public void setInAppCategory(NotificationCategory inAppCategory) { this.inAppCategory = inAppCategory; }
    public UUID getRelatedOrderId() { return relatedOrderId; }
    public void setRelatedOrderId(UUID relatedOrderId) { this.relatedOrderId = relatedOrderId; }
    public UUID getRelatedFlexibleRequestId() { return relatedFlexibleRequestId; }
    public void setRelatedFlexibleRequestId(UUID relatedFlexibleRequestId) { this.relatedFlexibleRequestId = relatedFlexibleRequestId; }
    public OutboxDeliveryStatus getStatus() { return status; }
    public void setStatus(OutboxDeliveryStatus status) { this.status = status; }
    public int getAttemptCount() { return attemptCount; }
    public void setAttemptCount(int attemptCount) { this.attemptCount = attemptCount; }
    public int getMaxAttempts() { return maxAttempts; }
    public void setMaxAttempts(int maxAttempts) { this.maxAttempts = maxAttempts; }
    public Instant getNextAttemptAt() { return nextAttemptAt; }
    public void setNextAttemptAt(Instant nextAttemptAt) { this.nextAttemptAt = nextAttemptAt; }
    public Instant getLastAttemptAt() { return lastAttemptAt; }
    public void setLastAttemptAt(Instant lastAttemptAt) { this.lastAttemptAt = lastAttemptAt; }
    public String getLastError() { return lastError; }
    public void setLastError(String lastError) { this.lastError = lastError; }
    public String getEmailProvider() { return emailProvider; }
    public void setEmailProvider(String emailProvider) { this.emailProvider = emailProvider; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campus_batch_status_history")
public class CampusBatchStatusHistory {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id", nullable = false)
    private CampusDeliveryBatch batch;

    @Column(name = "actor_user_id")
    private UUID actorUserId;

    @Column(name = "actor_email", nullable = false, length = 254)
    private String actorEmail;

    @Column(name = "actor_role", nullable = false, length = 32)
    private String actorRole;

    @Enumerated(EnumType.STRING)
    @Column(name = "previous_status", length = 32)
    private CampusDeliveryBatchStatus previousStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", nullable = false, length = 32)
    private CampusDeliveryBatchStatus newStatus;

    @Column(name = "operational_note", length = 500)
    private String operationalNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public CampusDeliveryBatch getBatch() { return batch; }
    public void setBatch(CampusDeliveryBatch batch) { this.batch = batch; }
    public UUID getActorUserId() { return actorUserId; }
    public void setActorUserId(UUID actorUserId) { this.actorUserId = actorUserId; }
    public String getActorEmail() { return actorEmail; }
    public void setActorEmail(String actorEmail) { this.actorEmail = actorEmail; }
    public String getActorRole() { return actorRole; }
    public void setActorRole(String actorRole) { this.actorRole = actorRole; }
    public CampusDeliveryBatchStatus getPreviousStatus() { return previousStatus; }
    public void setPreviousStatus(CampusDeliveryBatchStatus previousStatus) { this.previousStatus = previousStatus; }
    public CampusDeliveryBatchStatus getNewStatus() { return newStatus; }
    public void setNewStatus(CampusDeliveryBatchStatus newStatus) { this.newStatus = newStatus; }
    public String getOperationalNote() { return operationalNote; }
    public void setOperationalNote(String operationalNote) { this.operationalNote = operationalNote; }
    public Instant getCreatedAt() { return createdAt; }
}

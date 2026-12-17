package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campus_pickup_qr_tokens")
public class CampusPickupQrToken {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private CampusOrder order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pickup_point_id", nullable = false)
    private CampusPickupPoint pickupPoint;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    @Column(name = "encrypted_token", nullable = false, length = 512)
    private String encryptedToken;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "used_at")
    private Instant usedAt;

    @Column(name = "used_by_admin_id")
    private UUID usedByAdminId;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "regeneration_count", nullable = false)
    private int regenerationCount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public CampusOrder getOrder() { return order; }
    public void setOrder(CampusOrder order) { this.order = order; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public CampusPickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(CampusPickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public String getTokenHash() { return tokenHash; }
    public void setTokenHash(String tokenHash) { this.tokenHash = tokenHash; }
    public String getEncryptedToken() { return encryptedToken; }
    public void setEncryptedToken(String encryptedToken) { this.encryptedToken = encryptedToken; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getUsedAt() { return usedAt; }
    public void setUsedAt(Instant usedAt) { this.usedAt = usedAt; }
    public UUID getUsedByAdminId() { return usedByAdminId; }
    public void setUsedByAdminId(UUID usedByAdminId) { this.usedByAdminId = usedByAdminId; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
    public int getRegenerationCount() { return regenerationCount; }
    public void setRegenerationCount(int regenerationCount) { this.regenerationCount = regenerationCount; }
    public Instant getCreatedAt() { return createdAt; }
}

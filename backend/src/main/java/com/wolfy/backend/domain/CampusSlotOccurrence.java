package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "campus_slot_occurrences")
public class CampusSlotOccurrence {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private CampusDeliverySlot slot;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pickup_point_id", nullable = false)
    private CampusPickupPoint pickupPoint;

    @Column(name = "delivery_date", nullable = false)
    private LocalDate deliveryDate;

    @Column(name = "slot_code_snapshot", nullable = false, length = 48)
    private String slotCodeSnapshot;

    @Column(name = "slot_name_snapshot", nullable = false, length = 120)
    private String slotNameSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "slot_type", nullable = false, length = 32)
    private CampusSlotType slotType;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "start_time", nullable = false, length = 8)
    private LocalTime startTime;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "end_time", nullable = false, length = 8)
    private LocalTime endTime;

    @Column(nullable = false, length = 64)
    private String timezone = "Asia/Kolkata";

    @Column(name = "cutoff_at", nullable = false)
    private Instant cutoffAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private SlotOccurrenceStatus status = SlotOccurrenceStatus.OPEN;

    @Column(name = "closure_reason", length = 500)
    private String closureReason;

    @Column(name = "closed_by")
    private UUID closedBy;

    @Column(name = "closed_at")
    private Instant closedAt;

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
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public CampusDeliverySlot getSlot() { return slot; }
    public void setSlot(CampusDeliverySlot slot) { this.slot = slot; }
    public CampusPickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(CampusPickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public LocalDate getDeliveryDate() { return deliveryDate; }
    public void setDeliveryDate(LocalDate deliveryDate) { this.deliveryDate = deliveryDate; }
    public String getSlotCodeSnapshot() { return slotCodeSnapshot; }
    public void setSlotCodeSnapshot(String slotCodeSnapshot) { this.slotCodeSnapshot = slotCodeSnapshot; }
    public String getSlotNameSnapshot() { return slotNameSnapshot; }
    public void setSlotNameSnapshot(String slotNameSnapshot) { this.slotNameSnapshot = slotNameSnapshot; }
    public CampusSlotType getSlotType() { return slotType; }
    public void setSlotType(CampusSlotType slotType) { this.slotType = slotType; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
    public String getTimezone() { return timezone; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public Instant getCutoffAt() { return cutoffAt; }
    public void setCutoffAt(Instant cutoffAt) { this.cutoffAt = cutoffAt; }
    public SlotOccurrenceStatus getStatus() { return status; }
    public void setStatus(SlotOccurrenceStatus status) { this.status = status; }
    public String getClosureReason() { return closureReason; }
    public void setClosureReason(String closureReason) { this.closureReason = closureReason; }
    public UUID getClosedBy() { return closedBy; }
    public void setClosedBy(UUID closedBy) { this.closedBy = closedBy; }
    public Instant getClosedAt() { return closedAt; }
    public void setClosedAt(Instant closedAt) { this.closedAt = closedAt; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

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
@Table(name = "campus_delivery_batches")
public class CampusDeliveryBatch {

    @Id
    private UUID id;

    @Column(name = "batch_reference", nullable = false, unique = true, length = 40)
    private String batchReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "occurrence_id", nullable = false)
    private CampusSlotOccurrence occurrence;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private CampusDeliverySlot slot;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pickup_point_id", nullable = false)
    private CampusPickupPoint pickupPoint;

    @Column(name = "delivery_date", nullable = false)
    private LocalDate deliveryDate;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "window_start", nullable = false, length = 8)
    private LocalTime windowStart;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "window_end", nullable = false, length = 8)
    private LocalTime windowEnd;

    @Column(name = "vendor_id", length = 80)
    private String vendorId;

    @Column(name = "vendor_name", length = 160)
    private String vendorName;

    @Enumerated(EnumType.STRING)
    @Column(name = "batch_mode", nullable = false, length = 32)
    private CampusSlotType batchMode = CampusSlotType.SCHEDULED_SLOT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CampusDeliveryBatchStatus status = CampusDeliveryBatchStatus.PLANNED;

    @Column(name = "operational_notes", length = 500)
    private String operationalNotes;

    @Column(name = "created_by")
    private UUID createdBy;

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
    public String getBatchReference() { return batchReference; }
    public void setBatchReference(String batchReference) { this.batchReference = batchReference; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public CampusSlotOccurrence getOccurrence() { return occurrence; }
    public void setOccurrence(CampusSlotOccurrence occurrence) { this.occurrence = occurrence; }
    public CampusDeliverySlot getSlot() { return slot; }
    public void setSlot(CampusDeliverySlot slot) { this.slot = slot; }
    public CampusPickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(CampusPickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public LocalDate getDeliveryDate() { return deliveryDate; }
    public void setDeliveryDate(LocalDate deliveryDate) { this.deliveryDate = deliveryDate; }
    public LocalTime getWindowStart() { return windowStart; }
    public void setWindowStart(LocalTime windowStart) { this.windowStart = windowStart; }
    public LocalTime getWindowEnd() { return windowEnd; }
    public void setWindowEnd(LocalTime windowEnd) { this.windowEnd = windowEnd; }
    public String getVendorId() { return vendorId; }
    public void setVendorId(String vendorId) { this.vendorId = vendorId; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public CampusDeliveryBatchStatus getStatus() { return status; }
    public void setStatus(CampusDeliveryBatchStatus status) { this.status = status; }
    public CampusSlotType getBatchMode() { return batchMode; }
    public void setBatchMode(CampusSlotType batchMode) { this.batchMode = batchMode; }
    public String getOperationalNotes() { return operationalNotes; }
    public void setOperationalNotes(String operationalNotes) { this.operationalNotes = operationalNotes; }
    public UUID getCreatedBy() { return createdBy; }
    public void setCreatedBy(UUID createdBy) { this.createdBy = createdBy; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

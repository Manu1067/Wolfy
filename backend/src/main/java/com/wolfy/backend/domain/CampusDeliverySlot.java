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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "campus_delivery_slots")
public class CampusDeliverySlot {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @Column(name = "slot_code", nullable = false, length = 48)
    private String slotCode;

    @Column(name = "slot_name", nullable = false, length = 120)
    private String slotName;

    @Enumerated(EnumType.STRING)
    @Column(name = "slot_type", nullable = false, length = 32)
    private CampusSlotType slotType = CampusSlotType.SCHEDULED_SLOT;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "cutoff_minutes_before", nullable = false)
    private int cutoffMinutesBefore = 30;

    @Column(name = "base_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseDeliveryFeeInr = new BigDecimal("15.00");

    @Column(name = "verified_student_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal verifiedStudentDeliveryFeeInr = new BigDecimal("5.00");

    @Column(name = "verified_student_discount_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal verifiedStudentDiscountPct = new BigDecimal("10.00");

    @Column(name = "min_order_value_inr", precision = 10, scale = 2)
    private BigDecimal minOrderValueInr;

    @Column(name = "min_student_count")
    private Integer minStudentCount;

    @Column(name = "off_slot_threshold_inr", precision = 10, scale = 2)
    private BigDecimal offSlotThresholdInr;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = now;
        enforceScheduledRule();
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        enforceScheduledRule();
        updatedAt = Instant.now();
    }

    private void enforceScheduledRule() {
        if (slotType == CampusSlotType.SCHEDULED_SLOT) {
            minOrderValueInr = null;
            minStudentCount = null;
            offSlotThresholdInr = null;
        }
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public String getSlotCode() { return slotCode; }
    public void setSlotCode(String slotCode) { this.slotCode = slotCode; }
    public String getSlotName() { return slotName; }
    public void setSlotName(String slotName) { this.slotName = slotName; }
    public CampusSlotType getSlotType() { return slotType; }
    public void setSlotType(CampusSlotType slotType) { this.slotType = slotType; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }
    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
    public int getCutoffMinutesBefore() { return cutoffMinutesBefore; }
    public void setCutoffMinutesBefore(int cutoffMinutesBefore) { this.cutoffMinutesBefore = cutoffMinutesBefore; }
    public BigDecimal getBaseDeliveryFeeInr() { return baseDeliveryFeeInr; }
    public void setBaseDeliveryFeeInr(BigDecimal baseDeliveryFeeInr) { this.baseDeliveryFeeInr = baseDeliveryFeeInr; }
    public BigDecimal getVerifiedStudentDeliveryFeeInr() { return verifiedStudentDeliveryFeeInr; }
    public void setVerifiedStudentDeliveryFeeInr(BigDecimal verifiedStudentDeliveryFeeInr) { this.verifiedStudentDeliveryFeeInr = verifiedStudentDeliveryFeeInr; }
    public BigDecimal getVerifiedStudentDiscountPct() { return verifiedStudentDiscountPct; }
    public void setVerifiedStudentDiscountPct(BigDecimal verifiedStudentDiscountPct) { this.verifiedStudentDiscountPct = verifiedStudentDiscountPct; }
    public BigDecimal getMinOrderValueInr() { return minOrderValueInr; }
    public void setMinOrderValueInr(BigDecimal minOrderValueInr) { this.minOrderValueInr = minOrderValueInr; }
    public Integer getMinStudentCount() { return minStudentCount; }
    public void setMinStudentCount(Integer minStudentCount) { this.minStudentCount = minStudentCount; }
    public BigDecimal getOffSlotThresholdInr() { return offSlotThresholdInr; }
    public void setOffSlotThresholdInr(BigDecimal offSlotThresholdInr) { this.offSlotThresholdInr = offSlotThresholdInr; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

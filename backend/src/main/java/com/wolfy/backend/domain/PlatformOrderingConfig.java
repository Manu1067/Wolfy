package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

@Entity
@Table(name = "platform_ordering_config")
public class PlatformOrderingConfig {

    @Id
    @Column(name = "config_key", length = 64)
    private String configKey = "DEFAULT";

    @Enumerated(EnumType.STRING)
    @Column(name = "active_provider", nullable = false, length = 32)
    private CampusFoodProviderMode activeProvider = CampusFoodProviderMode.MOCK_DEV;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "default_lunch_start", nullable = false, length = 8)
    private LocalTime defaultLunchStart = LocalTime.of(12, 30);

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "default_lunch_end", nullable = false, length = 8)
    private LocalTime defaultLunchEnd = LocalTime.of(14, 0);

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "default_evening_start", nullable = false, length = 8)
    private LocalTime defaultEveningStart = LocalTime.of(18, 0);

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "default_evening_end", nullable = false, length = 8)
    private LocalTime defaultEveningEnd = LocalTime.of(20, 0);

    @Column(name = "default_scheduled_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal defaultScheduledDeliveryFeeInr = new BigDecimal("15.00");

    @Column(name = "default_verified_student_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal defaultVerifiedStudentDeliveryFeeInr = new BigDecimal("5.00");

    @Column(name = "default_verified_student_discount_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultVerifiedStudentDiscountPct = new BigDecimal("10.00");

    @Column(name = "default_off_slot_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal defaultOffSlotDeliveryFeeInr = new BigDecimal("39.00");

    @Column(name = "default_off_slot_demand_threshold_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal defaultOffSlotDemandThresholdInr = new BigDecimal("2000.00");

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public String getConfigKey() { return configKey; }
    public void setConfigKey(String configKey) { this.configKey = configKey; }
    public CampusFoodProviderMode getActiveProvider() { return activeProvider; }
    public void setActiveProvider(CampusFoodProviderMode activeProvider) { this.activeProvider = activeProvider; }
    public LocalTime getDefaultLunchStart() { return defaultLunchStart; }
    public void setDefaultLunchStart(LocalTime defaultLunchStart) { this.defaultLunchStart = defaultLunchStart; }
    public LocalTime getDefaultLunchEnd() { return defaultLunchEnd; }
    public void setDefaultLunchEnd(LocalTime defaultLunchEnd) { this.defaultLunchEnd = defaultLunchEnd; }
    public LocalTime getDefaultEveningStart() { return defaultEveningStart; }
    public void setDefaultEveningStart(LocalTime defaultEveningStart) { this.defaultEveningStart = defaultEveningStart; }
    public LocalTime getDefaultEveningEnd() { return defaultEveningEnd; }
    public void setDefaultEveningEnd(LocalTime defaultEveningEnd) { this.defaultEveningEnd = defaultEveningEnd; }
    public BigDecimal getDefaultScheduledDeliveryFeeInr() { return defaultScheduledDeliveryFeeInr; }
    public void setDefaultScheduledDeliveryFeeInr(BigDecimal defaultScheduledDeliveryFeeInr) { this.defaultScheduledDeliveryFeeInr = defaultScheduledDeliveryFeeInr; }
    public BigDecimal getDefaultVerifiedStudentDeliveryFeeInr() { return defaultVerifiedStudentDeliveryFeeInr; }
    public void setDefaultVerifiedStudentDeliveryFeeInr(BigDecimal defaultVerifiedStudentDeliveryFeeInr) { this.defaultVerifiedStudentDeliveryFeeInr = defaultVerifiedStudentDeliveryFeeInr; }
    public BigDecimal getDefaultVerifiedStudentDiscountPct() { return defaultVerifiedStudentDiscountPct; }
    public void setDefaultVerifiedStudentDiscountPct(BigDecimal defaultVerifiedStudentDiscountPct) { this.defaultVerifiedStudentDiscountPct = defaultVerifiedStudentDiscountPct; }
    public BigDecimal getDefaultOffSlotDeliveryFeeInr() { return defaultOffSlotDeliveryFeeInr; }
    public void setDefaultOffSlotDeliveryFeeInr(BigDecimal defaultOffSlotDeliveryFeeInr) { this.defaultOffSlotDeliveryFeeInr = defaultOffSlotDeliveryFeeInr; }
    public BigDecimal getDefaultOffSlotDemandThresholdInr() { return defaultOffSlotDemandThresholdInr; }
    public void setDefaultOffSlotDemandThresholdInr(BigDecimal defaultOffSlotDemandThresholdInr) { this.defaultOffSlotDemandThresholdInr = defaultOffSlotDemandThresholdInr; }
    public UUID getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(UUID updatedBy) { this.updatedBy = updatedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
}

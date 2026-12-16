package com.wolfy.backend.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "flexible_off_slot_requests")
public class FlexibleOffSlotRequest {

    @Id
    private UUID id;

    @Column(name = "request_number", nullable = false, unique = true, length = 40)
    private String requestNumber;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private CampusDeliverySlot slot;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pickup_point_id", nullable = false)
    private CampusPickupPoint pickupPoint;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "occurrence_id")
    private CampusSlotOccurrence occurrence;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "delivery_batch_id")
    private CampusDeliveryBatch deliveryBatch;

    @Column(name = "requested_delivery_date", nullable = false)
    private LocalDate requestedDeliveryDate;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "requested_start_time", nullable = false, length = 8)
    private LocalTime requestedStartTime;

    @Convert(converter = LocalTimeStringConverter.class)
    @Column(name = "requested_end_time", nullable = false, length = 8)
    private LocalTime requestedEndTime;

    @Column(name = "demand_window_key", nullable = false, length = 64)
    private String demandWindowKey;

    @Column(name = "vendor_id", nullable = false, length = 80)
    private String vendorId;

    @Column(name = "vendor_name", nullable = false, length = 160)
    private String vendorName;

    @Column(name = "provider_source", nullable = false, length = 32)
    private String providerSource;

    @Column(name = "is_mock_request", nullable = false)
    private boolean mockRequest = true;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private FlexibleOffSlotRequestStatus status = FlexibleOffSlotRequestStatus.REQUESTED;

    @Column(name = "item_subtotal_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal itemSubtotalInr;

    @Column(name = "base_delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal baseDeliveryFeeInr;

    @Column(name = "additional_off_slot_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal additionalOffSlotFeeInr = BigDecimal.ZERO;

    @Column(name = "total_estimated_payable_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalEstimatedPayableInr;

    @Column(name = "illustrative_threshold_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal illustrativeThresholdInr = new BigDecimal("2000.00");

    @Column(name = "combined_demand_at_submit_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal combinedDemandAtSubmitInr = BigDecimal.ZERO;

    @Column(name = "threshold_signal_reached", nullable = false)
    private boolean thresholdSignalReached;

    @Column(name = "fulfillment_confirmed", nullable = false)
    private boolean fulfillmentConfirmed;

    @Column(name = "fulfillment_confirmed_by")
    private UUID fulfillmentConfirmedBy;

    @Column(name = "fulfillment_confirmed_at")
    private Instant fulfillmentConfirmedAt;

    @Column(name = "decision_reason", length = 500)
    private String decisionReason;

    @Column(name = "student_note", length = 300)
    private String studentNote;

    @Column(name = "active_dedup_key", unique = true, length = 160)
    private String activeDedupKey;

    @Column(name = "collected_at")
    private Instant collectedAt;

    @Column(name = "collected_by_admin_id")
    private UUID collectedByAdminId;

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @OneToMany(mappedBy = "request", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<FlexibleOffSlotRequestItem> items = new ArrayList<>();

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

    public void addItem(FlexibleOffSlotRequestItem item) {
        item.setRequest(this);
        this.items.add(item);
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getRequestNumber() { return requestNumber; }
    public void setRequestNumber(String requestNumber) { this.requestNumber = requestNumber; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public CampusDeliverySlot getSlot() { return slot; }
    public void setSlot(CampusDeliverySlot slot) { this.slot = slot; }
    public CampusPickupPoint getPickupPoint() { return pickupPoint; }
    public void setPickupPoint(CampusPickupPoint pickupPoint) { this.pickupPoint = pickupPoint; }
    public CampusSlotOccurrence getOccurrence() { return occurrence; }
    public void setOccurrence(CampusSlotOccurrence occurrence) { this.occurrence = occurrence; }
    public CampusDeliveryBatch getDeliveryBatch() { return deliveryBatch; }
    public void setDeliveryBatch(CampusDeliveryBatch deliveryBatch) { this.deliveryBatch = deliveryBatch; }
    public LocalDate getRequestedDeliveryDate() { return requestedDeliveryDate; }
    public void setRequestedDeliveryDate(LocalDate requestedDeliveryDate) { this.requestedDeliveryDate = requestedDeliveryDate; }
    public LocalTime getRequestedStartTime() { return requestedStartTime; }
    public void setRequestedStartTime(LocalTime requestedStartTime) { this.requestedStartTime = requestedStartTime; }
    public LocalTime getRequestedEndTime() { return requestedEndTime; }
    public void setRequestedEndTime(LocalTime requestedEndTime) { this.requestedEndTime = requestedEndTime; }
    public String getDemandWindowKey() { return demandWindowKey; }
    public void setDemandWindowKey(String demandWindowKey) { this.demandWindowKey = demandWindowKey; }
    public String getVendorId() { return vendorId; }
    public void setVendorId(String vendorId) { this.vendorId = vendorId; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public String getProviderSource() { return providerSource; }
    public void setProviderSource(String providerSource) { this.providerSource = providerSource; }
    public boolean isMockRequest() { return mockRequest; }
    public void setMockRequest(boolean mockRequest) { this.mockRequest = mockRequest; }
    public FlexibleOffSlotRequestStatus getStatus() { return status; }
    public void setStatus(FlexibleOffSlotRequestStatus status) { this.status = status; }
    public BigDecimal getItemSubtotalInr() { return itemSubtotalInr; }
    public void setItemSubtotalInr(BigDecimal itemSubtotalInr) { this.itemSubtotalInr = itemSubtotalInr; }
    public BigDecimal getBaseDeliveryFeeInr() { return baseDeliveryFeeInr; }
    public void setBaseDeliveryFeeInr(BigDecimal baseDeliveryFeeInr) { this.baseDeliveryFeeInr = baseDeliveryFeeInr; }
    public BigDecimal getAdditionalOffSlotFeeInr() { return additionalOffSlotFeeInr; }
    public void setAdditionalOffSlotFeeInr(BigDecimal additionalOffSlotFeeInr) { this.additionalOffSlotFeeInr = additionalOffSlotFeeInr; }
    public BigDecimal getTotalEstimatedPayableInr() { return totalEstimatedPayableInr; }
    public void setTotalEstimatedPayableInr(BigDecimal totalEstimatedPayableInr) { this.totalEstimatedPayableInr = totalEstimatedPayableInr; }
    public BigDecimal getIllustrativeThresholdInr() { return illustrativeThresholdInr; }
    public void setIllustrativeThresholdInr(BigDecimal illustrativeThresholdInr) { this.illustrativeThresholdInr = illustrativeThresholdInr; }
    public BigDecimal getCombinedDemandAtSubmitInr() { return combinedDemandAtSubmitInr; }
    public void setCombinedDemandAtSubmitInr(BigDecimal combinedDemandAtSubmitInr) { this.combinedDemandAtSubmitInr = combinedDemandAtSubmitInr; }
    public boolean isThresholdSignalReached() { return thresholdSignalReached; }
    public void setThresholdSignalReached(boolean thresholdSignalReached) { this.thresholdSignalReached = thresholdSignalReached; }
    public boolean isFulfillmentConfirmed() { return fulfillmentConfirmed; }
    public void setFulfillmentConfirmed(boolean fulfillmentConfirmed) { this.fulfillmentConfirmed = fulfillmentConfirmed; }
    public UUID getFulfillmentConfirmedBy() { return fulfillmentConfirmedBy; }
    public void setFulfillmentConfirmedBy(UUID fulfillmentConfirmedBy) { this.fulfillmentConfirmedBy = fulfillmentConfirmedBy; }
    public Instant getFulfillmentConfirmedAt() { return fulfillmentConfirmedAt; }
    public void setFulfillmentConfirmedAt(Instant fulfillmentConfirmedAt) { this.fulfillmentConfirmedAt = fulfillmentConfirmedAt; }
    public String getDecisionReason() { return decisionReason; }
    public void setDecisionReason(String decisionReason) { this.decisionReason = decisionReason; }
    public String getStudentNote() { return studentNote; }
    public void setStudentNote(String studentNote) { this.studentNote = studentNote; }
    public String getActiveDedupKey() { return activeDedupKey; }
    public void setActiveDedupKey(String activeDedupKey) { this.activeDedupKey = activeDedupKey; }
    public Instant getCollectedAt() { return collectedAt; }
    public void setCollectedAt(Instant collectedAt) { this.collectedAt = collectedAt; }
    public UUID getCollectedByAdminId() { return collectedByAdminId; }
    public void setCollectedByAdminId(UUID collectedByAdminId) { this.collectedByAdminId = collectedByAdminId; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public List<FlexibleOffSlotRequestItem> getItems() { return items; }
}

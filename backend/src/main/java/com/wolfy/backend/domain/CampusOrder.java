package com.wolfy.backend.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "campus_orders")
public class CampusOrder {

    @Id
    private UUID id;

    @Column(name = "order_number", nullable = false, unique = true, length = 40)
    private String orderNumber;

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

    @Column(name = "collected_at")
    private Instant collectedAt;

    @Column(name = "collected_by_admin_id")
    private UUID collectedByAdminId;

    @Version
    @Column(nullable = false)
    private long version;

    @Enumerated(EnumType.STRING)
    @Column(name = "order_mode", nullable = false, length = 32)
    private CampusSlotType orderMode;

    @Column(name = "target_delivery_date", nullable = false)
    private LocalDate targetDeliveryDate;

    @Column(name = "vendor_id", nullable = false, length = 80)
    private String vendorId;

    @Column(name = "vendor_name", nullable = false, length = 160)
    private String vendorName;

    @Column(name = "provider_source", nullable = false, length = 32)
    private String providerSource;

    @Column(name = "is_mock_order", nullable = false)
    private boolean mockOrder = true;

    @Column(name = "external_provider_order_ref", length = 120)
    private String externalProviderOrderRef;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CampusOrderStatus status = CampusOrderStatus.PLACED;

    @Column(name = "item_subtotal_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal itemSubtotalInr;

    @Column(name = "delivery_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFeeInr;

    @Column(name = "benefit_discount_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal benefitDiscountInr = BigDecimal.ZERO;

    @Column(name = "total_payable_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalPayableInr;

    @Column(name = "verified_benefit_applied", nullable = false)
    private boolean verifiedBenefitApplied;

    @Column(name = "benefit_summary", length = 255)
    private String benefitSummary;

    @Column(name = "applied_offer_id")
    private UUID appliedOfferId;

    @Column(name = "applied_offer_code", length = 48)
    private String appliedOfferCode;

    @Column(name = "promo_discount_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal promoDiscountInr = BigDecimal.ZERO;

    @Column(name = "delivery_fee_saved_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFeeSavedInr = BigDecimal.ZERO;

    @Column(name = "off_slot_threshold_inr", precision = 10, scale = 2)
    private BigDecimal offSlotThresholdInr;

    @Column(name = "off_slot_combined_demand_inr", precision = 10, scale = 2)
    private BigDecimal offSlotCombinedDemandInr;

    @Column(length = 300)
    private String note;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CampusOrderItem> items = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = now;
        if (orderMode == CampusSlotType.SCHEDULED_SLOT) {
            offSlotThresholdInr = null;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        if (orderMode == CampusSlotType.SCHEDULED_SLOT) {
            offSlotThresholdInr = null;
        }
        updatedAt = Instant.now();
    }

    public void addItem(CampusOrderItem item) {
        item.setOrder(this);
        items.add(item);
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getOrderNumber() { return orderNumber; }
    public void setOrderNumber(String orderNumber) { this.orderNumber = orderNumber; }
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
    public Instant getCollectedAt() { return collectedAt; }
    public void setCollectedAt(Instant collectedAt) { this.collectedAt = collectedAt; }
    public UUID getCollectedByAdminId() { return collectedByAdminId; }
    public void setCollectedByAdminId(UUID collectedByAdminId) { this.collectedByAdminId = collectedByAdminId; }
    public long getVersion() { return version; }
    public CampusSlotType getOrderMode() { return orderMode; }
    public void setOrderMode(CampusSlotType orderMode) { this.orderMode = orderMode; }
    public LocalDate getTargetDeliveryDate() { return targetDeliveryDate; }
    public void setTargetDeliveryDate(LocalDate targetDeliveryDate) { this.targetDeliveryDate = targetDeliveryDate; }
    public String getVendorId() { return vendorId; }
    public void setVendorId(String vendorId) { this.vendorId = vendorId; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public String getProviderSource() { return providerSource; }
    public void setProviderSource(String providerSource) { this.providerSource = providerSource; }
    public boolean isMockOrder() { return mockOrder; }
    public void setMockOrder(boolean mockOrder) { this.mockOrder = mockOrder; }
    public String getExternalProviderOrderRef() { return externalProviderOrderRef; }
    public void setExternalProviderOrderRef(String externalProviderOrderRef) { this.externalProviderOrderRef = externalProviderOrderRef; }
    public CampusOrderStatus getStatus() { return status; }
    public void setStatus(CampusOrderStatus status) { this.status = status; }
    public BigDecimal getItemSubtotalInr() { return itemSubtotalInr; }
    public void setItemSubtotalInr(BigDecimal itemSubtotalInr) { this.itemSubtotalInr = itemSubtotalInr; }
    public BigDecimal getDeliveryFeeInr() { return deliveryFeeInr; }
    public void setDeliveryFeeInr(BigDecimal deliveryFeeInr) { this.deliveryFeeInr = deliveryFeeInr; }
    public BigDecimal getBenefitDiscountInr() { return benefitDiscountInr; }
    public void setBenefitDiscountInr(BigDecimal benefitDiscountInr) { this.benefitDiscountInr = benefitDiscountInr; }
    public BigDecimal getTotalPayableInr() { return totalPayableInr; }
    public void setTotalPayableInr(BigDecimal totalPayableInr) { this.totalPayableInr = totalPayableInr; }
    public boolean isVerifiedBenefitApplied() { return verifiedBenefitApplied; }
    public void setVerifiedBenefitApplied(boolean verifiedBenefitApplied) { this.verifiedBenefitApplied = verifiedBenefitApplied; }
    public String getBenefitSummary() { return benefitSummary; }
    public void setBenefitSummary(String benefitSummary) { this.benefitSummary = benefitSummary; }
    public UUID getAppliedOfferId() { return appliedOfferId; }
    public void setAppliedOfferId(UUID appliedOfferId) { this.appliedOfferId = appliedOfferId; }
    public String getAppliedOfferCode() { return appliedOfferCode; }
    public void setAppliedOfferCode(String appliedOfferCode) { this.appliedOfferCode = appliedOfferCode; }
    public BigDecimal getPromoDiscountInr() { return promoDiscountInr; }
    public void setPromoDiscountInr(BigDecimal promoDiscountInr) { this.promoDiscountInr = promoDiscountInr; }
    public BigDecimal getDeliveryFeeSavedInr() { return deliveryFeeSavedInr; }
    public void setDeliveryFeeSavedInr(BigDecimal deliveryFeeSavedInr) { this.deliveryFeeSavedInr = deliveryFeeSavedInr; }
    public BigDecimal getOffSlotThresholdInr() { return offSlotThresholdInr; }
    public void setOffSlotThresholdInr(BigDecimal offSlotThresholdInr) { this.offSlotThresholdInr = offSlotThresholdInr; }
    public BigDecimal getOffSlotCombinedDemandInr() { return offSlotCombinedDemandInr; }
    public void setOffSlotCombinedDemandInr(BigDecimal offSlotCombinedDemandInr) { this.offSlotCombinedDemandInr = offSlotCombinedDemandInr; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public List<CampusOrderItem> getItems() { return items; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

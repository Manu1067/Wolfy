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
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "campus_benefit_offers")
public class CampusBenefitOffer {

    @Id
    private UUID id;

    @Column(name = "offer_code", nullable = false, unique = true, length = 48)
    private String offerCode;

    @Column(nullable = false, length = 140)
    private String title;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "benefit_type", nullable = false, length = 32)
    private CampusBenefitType benefitType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CampusBenefitScope scope = CampusBenefitScope.PLATFORM_WIDE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "target_college_id")
    private College targetCollege;

    @Enumerated(EnumType.STRING)
    @Column(name = "applicable_slot_type", length = 32)
    private CampusSlotType applicableSlotType;

    @Column(name = "requires_college_verified", nullable = false)
    private boolean requiresCollegeVerified = true;

    @Column(name = "requires_coupon_code", nullable = false)
    private boolean requiresCouponCode = false;

    @Column(name = "discount_percentage", precision = 5, scale = 2)
    private BigDecimal discountPercentage;

    @Column(name = "max_discount_inr", precision = 10, scale = 2)
    private BigDecimal maxDiscountInr;

    @Column(name = "fixed_discount_inr", precision = 10, scale = 2)
    private BigDecimal fixedDiscountInr;

    @Column(name = "reduced_delivery_fee_inr", precision = 10, scale = 2)
    private BigDecimal reducedDeliveryFeeInr;

    @Column(name = "min_order_subtotal_inr", precision = 10, scale = 2)
    private BigDecimal minOrderSubtotalInr;

    @Column(name = "valid_from", nullable = false)
    private LocalDate validFrom;

    @Column(name = "valid_until", nullable = false)
    private LocalDate validUntil;

    @Column(name = "total_usage_limit")
    private Integer totalUsageLimit;

    @Column(name = "per_student_usage_limit")
    private Integer perStudentUsageLimit;

    @Column(name = "current_usage_count", nullable = false)
    private int currentUsageCount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private CampusBenefitStatus status = CampusBenefitStatus.ACTIVE;

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "created_by_role", nullable = false, length = 32)
    private String createdByRole;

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
    public String getOfferCode() { return offerCode; }
    public void setOfferCode(String offerCode) { this.offerCode = offerCode; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public CampusBenefitType getBenefitType() { return benefitType; }
    public void setBenefitType(CampusBenefitType benefitType) { this.benefitType = benefitType; }
    public CampusBenefitScope getScope() { return scope; }
    public void setScope(CampusBenefitScope scope) { this.scope = scope; }
    public College getTargetCollege() { return targetCollege; }
    public void setTargetCollege(College targetCollege) { this.targetCollege = targetCollege; }
    public CampusSlotType getApplicableSlotType() { return applicableSlotType; }
    public void setApplicableSlotType(CampusSlotType applicableSlotType) { this.applicableSlotType = applicableSlotType; }
    public boolean isRequiresCollegeVerified() { return requiresCollegeVerified; }
    public void setRequiresCollegeVerified(boolean requiresCollegeVerified) { this.requiresCollegeVerified = requiresCollegeVerified; }
    public boolean isRequiresCouponCode() { return requiresCouponCode; }
    public void setRequiresCouponCode(boolean requiresCouponCode) { this.requiresCouponCode = requiresCouponCode; }
    public BigDecimal getDiscountPercentage() { return discountPercentage; }
    public void setDiscountPercentage(BigDecimal discountPercentage) { this.discountPercentage = discountPercentage; }
    public BigDecimal getMaxDiscountInr() { return maxDiscountInr; }
    public void setMaxDiscountInr(BigDecimal maxDiscountInr) { this.maxDiscountInr = maxDiscountInr; }
    public BigDecimal getFixedDiscountInr() { return fixedDiscountInr; }
    public void setFixedDiscountInr(BigDecimal fixedDiscountInr) { this.fixedDiscountInr = fixedDiscountInr; }
    public BigDecimal getReducedDeliveryFeeInr() { return reducedDeliveryFeeInr; }
    public void setReducedDeliveryFeeInr(BigDecimal reducedDeliveryFeeInr) { this.reducedDeliveryFeeInr = reducedDeliveryFeeInr; }
    public BigDecimal getMinOrderSubtotalInr() { return minOrderSubtotalInr; }
    public void setMinOrderSubtotalInr(BigDecimal minOrderSubtotalInr) { this.minOrderSubtotalInr = minOrderSubtotalInr; }
    public LocalDate getValidFrom() { return validFrom; }
    public void setValidFrom(LocalDate validFrom) { this.validFrom = validFrom; }
    public LocalDate getValidUntil() { return validUntil; }
    public void setValidUntil(LocalDate validUntil) { this.validUntil = validUntil; }
    public Integer getTotalUsageLimit() { return totalUsageLimit; }
    public void setTotalUsageLimit(Integer totalUsageLimit) { this.totalUsageLimit = totalUsageLimit; }
    public Integer getPerStudentUsageLimit() { return perStudentUsageLimit; }
    public void setPerStudentUsageLimit(Integer perStudentUsageLimit) { this.perStudentUsageLimit = perStudentUsageLimit; }
    public int getCurrentUsageCount() { return currentUsageCount; }
    public void setCurrentUsageCount(int currentUsageCount) { this.currentUsageCount = currentUsageCount; }
    public CampusBenefitStatus getStatus() { return status; }
    public void setStatus(CampusBenefitStatus status) { this.status = status; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public String getCreatedByRole() { return createdByRole; }
    public void setCreatedByRole(String createdByRole) { this.createdByRole = createdByRole; }
    public long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

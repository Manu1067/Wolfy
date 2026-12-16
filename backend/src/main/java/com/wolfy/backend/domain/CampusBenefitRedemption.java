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
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "campus_benefit_redemptions")
public class CampusBenefitRedemption {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "offer_id", nullable = false)
    private CampusBenefitOffer offer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private CampusOrder order;

    @Column(name = "offer_code_snapshot", nullable = false, length = 48)
    private String offerCodeSnapshot;

    @Column(name = "offer_title_snapshot", nullable = false, length = 140)
    private String offerTitleSnapshot;

    @Enumerated(EnumType.STRING)
    @Column(name = "benefit_type_snapshot", nullable = false, length = 32)
    private CampusBenefitType benefitTypeSnapshot;

    @Column(name = "discount_applied_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal discountAppliedInr = BigDecimal.ZERO;

    @Column(name = "delivery_fee_saved_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal deliveryFeeSavedInr = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "redemption_status", nullable = false, length = 32)
    private BenefitRedemptionStatus redemptionStatus = BenefitRedemptionStatus.APPLIED;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
        if (createdAt == null) createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public CampusBenefitOffer getOffer() { return offer; }
    public void setOffer(CampusBenefitOffer offer) { this.offer = offer; }
    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }
    public College getCollege() { return college; }
    public void setCollege(College college) { this.college = college; }
    public CampusOrder getOrder() { return order; }
    public void setOrder(CampusOrder order) { this.order = order; }
    public String getOfferCodeSnapshot() { return offerCodeSnapshot; }
    public void setOfferCodeSnapshot(String offerCodeSnapshot) { this.offerCodeSnapshot = offerCodeSnapshot; }
    public String getOfferTitleSnapshot() { return offerTitleSnapshot; }
    public void setOfferTitleSnapshot(String offerTitleSnapshot) { this.offerTitleSnapshot = offerTitleSnapshot; }
    public CampusBenefitType getBenefitTypeSnapshot() { return benefitTypeSnapshot; }
    public void setBenefitTypeSnapshot(CampusBenefitType benefitTypeSnapshot) { this.benefitTypeSnapshot = benefitTypeSnapshot; }
    public BigDecimal getDiscountAppliedInr() { return discountAppliedInr; }
    public void setDiscountAppliedInr(BigDecimal discountAppliedInr) { this.discountAppliedInr = discountAppliedInr; }
    public BigDecimal getDeliveryFeeSavedInr() { return deliveryFeeSavedInr; }
    public void setDeliveryFeeSavedInr(BigDecimal deliveryFeeSavedInr) { this.deliveryFeeSavedInr = deliveryFeeSavedInr; }
    public BenefitRedemptionStatus getRedemptionStatus() { return redemptionStatus; }
    public void setRedemptionStatus(BenefitRedemptionStatus redemptionStatus) { this.redemptionStatus = redemptionStatus; }
    public Instant getCreatedAt() { return createdAt; }
}

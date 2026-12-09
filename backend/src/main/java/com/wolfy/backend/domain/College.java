package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "colleges")
public class College {

    @Id
    private UUID id;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(name = "campus_code", nullable = false, unique = true, length = 32)
    private String campusCode;

    @Column(length = 120)
    private String city;

    @Column(length = 120)
    private String state;

    @Column(name = "delivery_point", length = 200)
    private String deliveryPoint;

    @Column(name = "official_email_domain", length = 120)
    private String officialEmailDomain;

    @Column(name = "contact_email", length = 254)
    private String contactEmail;

    @Column(name = "contact_phone", length = 24)
    private String contactPhone;

    @Enumerated(EnumType.STRING)
    @Column(name = "onboarding_status", nullable = false, length = 32)
    private CollegeOnboardingStatus onboardingStatus = CollegeOnboardingStatus.PENDING_REVIEW;

    @Enumerated(EnumType.STRING)
    @Column(name = "serviceability_status", nullable = false, length = 32)
    private CollegeServiceabilityStatus serviceabilityStatus = CollegeServiceabilityStatus.UNSERVICED;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (id == null) {
            id = UUID.randomUUID();
        }
        if (createdAt == null) {
            createdAt = now;
        }
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCampusCode() {
        return campusCode;
    }

    public void setCampusCode(String campusCode) {
        this.campusCode = campusCode;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getDeliveryPoint() {
        return deliveryPoint;
    }

    public void setDeliveryPoint(String deliveryPoint) {
        this.deliveryPoint = deliveryPoint;
    }

    public String getOfficialEmailDomain() {
        return officialEmailDomain;
    }

    public void setOfficialEmailDomain(String officialEmailDomain) {
        this.officialEmailDomain = officialEmailDomain;
    }

    public String getContactEmail() {
        return contactEmail;
    }

    public void setContactEmail(String contactEmail) {
        this.contactEmail = contactEmail;
    }

    public String getContactPhone() {
        return contactPhone;
    }

    public void setContactPhone(String contactPhone) {
        this.contactPhone = contactPhone;
    }

    public CollegeOnboardingStatus getOnboardingStatus() {
        return onboardingStatus;
    }

    public void setOnboardingStatus(CollegeOnboardingStatus onboardingStatus) {
        this.onboardingStatus = onboardingStatus;
    }

    public CollegeServiceabilityStatus getServiceabilityStatus() {
        return serviceabilityStatus;
    }

    public void setServiceabilityStatus(CollegeServiceabilityStatus serviceabilityStatus) {
        this.serviceabilityStatus = serviceabilityStatus;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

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

    @Column(name = "address_line", length = 300)
    private String addressLine;

    @Column(length = 120)
    private String city;

    @Column(length = 120)
    private String state;

    @Column(name = "pin_code", length = 16)
    private String pinCode;

    @Column(nullable = false, length = 100)
    private String country = "India";

    @Column(nullable = false, length = 64)
    private String timezone = "Asia/Kolkata";

    @Column(name = "website_url", length = 255)
    private String websiteUrl;

    @Column(name = "college_type", length = 80)
    private String collegeType;

    @Column(name = "affiliation_details", length = 300)
    private String affiliationDetails;

    @Column(name = "delivery_point", length = 200)
    private String deliveryPoint;

    @Column(name = "official_email_domain", length = 120)
    private String officialEmailDomain;

    @Column(name = "contact_email", length = 254)
    private String contactEmail;

    @Column(name = "contact_phone", length = 24)
    private String contactPhone;

    @Column(name = "admin_contact_name", length = 120)
    private String adminContactName;

    @Column(name = "admin_designation", length = 120)
    private String adminDesignation;

    @Enumerated(EnumType.STRING)
    @Column(name = "onboarding_status", nullable = false, length = 32)
    private CollegeOnboardingStatus onboardingStatus = CollegeOnboardingStatus.PENDING_REVIEW;

    @Enumerated(EnumType.STRING)
    @Column(name = "serviceability_status", nullable = false, length = 32)
    private CollegeServiceabilityStatus serviceabilityStatus = CollegeServiceabilityStatus.UNSERVICED;

    @Column(name = "latest_feedback", length = 1000)
    private String latestFeedback;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "resubmission_count", nullable = false)
    private int resubmissionCount;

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
        if (submittedAt == null) {
            submittedAt = now;
        }
        if (country == null || country.isBlank()) {
            country = "India";
        }
        if (timezone == null || timezone.isBlank()) {
            timezone = "Asia/Kolkata";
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

    public String getAddressLine() {
        return addressLine;
    }

    public void setAddressLine(String addressLine) {
        this.addressLine = addressLine;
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

    public String getPinCode() {
        return pinCode;
    }

    public void setPinCode(String pinCode) {
        this.pinCode = pinCode;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getTimezone() {
        return timezone;
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public String getWebsiteUrl() {
        return websiteUrl;
    }

    public void setWebsiteUrl(String websiteUrl) {
        this.websiteUrl = websiteUrl;
    }

    public String getCollegeType() {
        return collegeType;
    }

    public void setCollegeType(String collegeType) {
        this.collegeType = collegeType;
    }

    public String getAffiliationDetails() {
        return affiliationDetails;
    }

    public void setAffiliationDetails(String affiliationDetails) {
        this.affiliationDetails = affiliationDetails;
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

    public String getAdminContactName() {
        return adminContactName;
    }

    public void setAdminContactName(String adminContactName) {
        this.adminContactName = adminContactName;
    }

    public String getAdminDesignation() {
        return adminDesignation;
    }

    public void setAdminDesignation(String adminDesignation) {
        this.adminDesignation = adminDesignation;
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

    public String getLatestFeedback() {
        return latestFeedback;
    }

    public void setLatestFeedback(String latestFeedback) {
        this.latestFeedback = latestFeedback;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public void setSubmittedAt(Instant submittedAt) {
        this.submittedAt = submittedAt;
    }

    public Instant getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(Instant reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public UUID getReviewedBy() {
        return reviewedBy;
    }

    public void setReviewedBy(UUID reviewedBy) {
        this.reviewedBy = reviewedBy;
    }

    public int getResubmissionCount() {
        return resubmissionCount;
    }

    public void setResubmissionCount(int resubmissionCount) {
        this.resubmissionCount = resubmissionCount;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

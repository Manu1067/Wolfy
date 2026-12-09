package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CollegeAdminRegisterRequest;
import com.wolfy.backend.api.dto.CollegeDtos.AdminCollegeListResponse;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeApplicationDetail;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeRegistrationRequest;
import com.wolfy.backend.api.dto.CollegeDtos.CollegeUpdateRequest;
import com.wolfy.backend.api.dto.CollegeDtos.RegistrationStatistics;
import com.wolfy.backend.api.dto.CollegeDtos.VerificationHistoryItem;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.CollegeVerificationHistory;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.CollegeVerificationHistoryRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CollegeRegistrationService {

    private final CollegeRepository collegeRepository;
    private final CollegeVerificationHistoryRepository historyRepository;
    private final UserRepository userRepository;
    private final AuthAuditService auditService;
    private final EmailDeliveryService emailDeliveryService;

    public CollegeRegistrationService(
            CollegeRepository collegeRepository,
            CollegeVerificationHistoryRepository historyRepository,
            UserRepository userRepository,
            AuthAuditService auditService,
            EmailDeliveryService emailDeliveryService) {
        this.collegeRepository = collegeRepository;
        this.historyRepository = historyRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.emailDeliveryService = emailDeliveryService;
    }

    @Transactional
    public College createCollegeFromAdminRegistration(CollegeAdminRegisterRequest request, String ipAddress) {
        String campusCode = request.campusCode().trim().toUpperCase(Locale.ROOT);
        String domain = normalizeDomain(request.officialEmailDomain());
        String collegeName = request.collegeName().trim();
        String city = request.city().trim();
        String deliveryPoint = request.deliveryPoint().trim();

        validateDuplicateCollege(null, campusCode, collegeName, city, deliveryPoint);

        College college = new College();
        college.setName(collegeName);
        college.setCampusCode(campusCode);
        college.setOfficialEmailDomain(domain);
        college.setContactEmail(request.officialEmail().trim().toLowerCase(Locale.ROOT));
        college.setContactPhone(request.phoneNumber().trim());
        college.setAddressLine(normalizeOptional(request.addressLine()));
        college.setCity(city);
        college.setState(request.state().trim());
        college.setPinCode(normalizeOptional(request.pinCode()));
        college.setCountry(normalizeCountry(request.country()));
        college.setWebsiteUrl(normalizeOptional(request.websiteUrl()));
        college.setCollegeType(normalizeOptional(request.collegeType()));
        college.setAffiliationDetails(normalizeOptional(request.affiliationDetails()));
        college.setDeliveryPoint(request.deliveryPoint().trim());
        college.setAdminContactName(request.name().trim());
        college.setAdminDesignation(normalizeOptional(request.designation()) != null ? request.designation().trim() : "College Administrator");
        college.setOnboardingStatus(CollegeOnboardingStatus.PENDING_REVIEW);
        college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
        college.setSubmittedAt(Instant.now());
        college = collegeRepository.save(college);

        recordHistory(
                college.getId(),
                null,
                request.name().trim(),
                request.officialEmail().trim().toLowerCase(Locale.ROOT),
                UserRole.COLLEGE_ADMIN.name(),
                "SUBMITTED",
                null,
                CollegeOnboardingStatus.PENDING_REVIEW,
                "Initial college registration submitted during administrator onboarding."
        );
        auditService.record(null, "COLLEGE_REGISTRATION_SUBMITTED", request.officialEmail().trim().toLowerCase(Locale.ROOT),
                ipAddress, "Campus=" + college.getCampusCode());

        return college;
    }

    @Transactional
    public CollegeApplicationDetail submitCollegeRegistration(
            WolfyPrincipal principal,
            CollegeRegistrationRequest request,
            String ipAddress) {

        User representative = userRepository.findWithCollegeById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User account not found"));

        if (representative.getRole() != UserRole.COLLEGE_ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only authorized college representatives can register a college");
        }
        if (representative.getCollege() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "COLLEGE_ALREADY_REGISTERED",
                    "Your administrator account is already linked to a college registration. Update or resubmit your existing application instead.");
        }

        String campusCode = request.campusCode().trim().toUpperCase(Locale.ROOT);
        String domain = normalizeDomain(request.officialEmailDomain());
        String collegeName = request.collegeName().trim();
        String city = request.city().trim();
        String deliveryPoint = request.deliveryPoint().trim();

        validateDuplicateCollege(null, campusCode, collegeName, city, deliveryPoint);

        College college = new College();
        college.setName(collegeName);
        college.setCampusCode(campusCode);
        college.setOfficialEmailDomain(domain);
        college.setContactEmail(request.officialContactEmail().trim().toLowerCase(Locale.ROOT));
        college.setContactPhone(request.contactPhone().trim());
        college.setAddressLine(request.addressLine().trim());
        college.setCity(city);
        college.setState(request.state().trim());
        college.setPinCode(request.pinCode().trim());
        college.setCountry(normalizeCountry(request.country()));
        college.setWebsiteUrl(request.websiteUrl().trim());
        college.setCollegeType(request.collegeType().trim());
        college.setAffiliationDetails(request.affiliationDetails().trim());
        college.setDeliveryPoint(request.deliveryPoint().trim());
        college.setAdminContactName(request.adminContactName().trim());
        college.setAdminDesignation(normalizeOptional(request.adminDesignation()) != null
                ? request.adminDesignation().trim()
                : representative.getAdminDesignation());
        college.setOnboardingStatus(CollegeOnboardingStatus.PENDING_REVIEW);
        college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
        college.setSubmittedAt(Instant.now());
        college = collegeRepository.save(college);

        representative.setCollege(college);
        userRepository.save(representative);

        recordHistory(
                college.getId(),
                representative.getId(),
                representative.getDisplayName(),
                representative.getEmail(),
                representative.getRole().name(),
                "SUBMITTED",
                null,
                CollegeOnboardingStatus.PENDING_REVIEW,
                "College registration request submitted."
        );
        auditService.record(representative.getId(), "COLLEGE_REGISTRATION_SUBMITTED", representative.getEmail(),
                ipAddress, "Campus=" + college.getCampusCode());

        return loadDetail(college);
    }

    @Transactional(readOnly = true)
    public CollegeApplicationDetail getMyRegistration(WolfyPrincipal principal) {
        College college = requireAssignedCollege(principal);
        return loadDetail(college);
    }

    @Transactional(readOnly = true)
    public List<VerificationHistoryItem> getMyRegistrationHistory(WolfyPrincipal principal) {
        College college = requireAssignedCollege(principal);
        return historyRepository.findAllByCollegeIdOrderByCreatedAtDesc(college.getId())
                .stream()
                .map(VerificationHistoryItem::from)
                .toList();
    }

    @Transactional
    public CollegeApplicationDetail updateMyRegistration(
            WolfyPrincipal principal,
            CollegeUpdateRequest request,
            String ipAddress) {

        User admin = userRepository.findWithCollegeById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User account not found"));

        College college = requireAssignedCollege(principal);
        if (college.getOnboardingStatus() == CollegeOnboardingStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "COLLEGE_SUSPENDED", "Suspended college registrations cannot be modified");
        }

        String domain = normalizeDomain(request.officialEmailDomain());
        String collegeName = request.collegeName().trim();
        String city = request.city().trim();
        String deliveryPoint = request.deliveryPoint().trim();
        validateDuplicateCollege(college.getId(), null, collegeName, city, deliveryPoint);

        CollegeOnboardingStatus previousStatus = college.getOnboardingStatus();

        college.setName(collegeName);
        college.setOfficialEmailDomain(domain);
        college.setContactEmail(request.officialContactEmail().trim().toLowerCase(Locale.ROOT));
        college.setContactPhone(request.contactPhone().trim());
        college.setAddressLine(request.addressLine().trim());
        college.setCity(city);
        college.setState(request.state().trim());
        college.setPinCode(request.pinCode().trim());
        college.setCountry(normalizeCountry(request.country()));
        college.setWebsiteUrl(request.websiteUrl().trim());
        college.setCollegeType(request.collegeType().trim());
        college.setAffiliationDetails(request.affiliationDetails().trim());
        college.setDeliveryPoint(request.deliveryPoint().trim());
        college.setAdminContactName(request.adminContactName().trim());
        college.setAdminDesignation(normalizeOptional(request.adminDesignation()));

        String action = "PROFILE_UPDATED";
        String comments = normalizeOptional(request.resubmissionNotes());

        if (request.resubmit()) {
            if (previousStatus != CollegeOnboardingStatus.REJECTED
                    && previousStatus != CollegeOnboardingStatus.NEEDS_MORE_INFORMATION) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "RESUBMISSION_NOT_ALLOWED",
                        "Only rejected or incomplete college applications can be resubmitted");
            }
            college.setOnboardingStatus(CollegeOnboardingStatus.PENDING_REVIEW);
            college.setResubmissionCount(college.getResubmissionCount() + 1);
            college.setSubmittedAt(Instant.now());
            action = "RESUBMITTED";
            if (comments == null) {
                comments = "Updated institution information and resubmitted for Wolfy verification.";
            }
        } else if (comments == null) {
            comments = "College profile details updated by college administrator.";
        }

        college = collegeRepository.save(college);

        recordHistory(
                college.getId(),
                admin.getId(),
                admin.getDisplayName(),
                admin.getEmail(),
                admin.getRole().name(),
                action,
                previousStatus,
                college.getOnboardingStatus(),
                comments
        );
        auditService.record(admin.getId(), "COLLEGE_" + action, admin.getEmail(), ipAddress,
                "Campus=" + college.getCampusCode() + ", status=" + college.getOnboardingStatus());

        return loadDetail(college);
    }

    @Transactional(readOnly = true)
    public AdminCollegeListResponse listCollegesForAdmin(CollegeOnboardingStatus statusFilter, String query) {
        List<College> all = collegeRepository.findAllByOrderBySubmittedAtDescNameAsc();
        String needle = query != null ? query.trim().toLowerCase(Locale.ROOT) : "";

        RegistrationStatistics stats = new RegistrationStatistics(
                all.size(),
                all.stream().filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.PENDING_REVIEW).count(),
                all.stream().filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.VERIFIED).count(),
                all.stream().filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.NEEDS_MORE_INFORMATION).count(),
                all.stream().filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.REJECTED).count(),
                all.stream().filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.SERVICEABLE).count(),
                all.stream().filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.UNSERVICED).count()
        );

        List<CollegeApplicationDetail> filtered = all.stream()
                .filter(c -> statusFilter == null || c.getOnboardingStatus() == statusFilter)
                .filter(c -> needle.isEmpty() || matchesSearch(c, needle))
                .map(c -> CollegeApplicationDetail.from(c, List.of()))
                .toList();

        return new AdminCollegeListResponse(stats, filtered);
    }

    @Transactional(readOnly = true)
    public CollegeApplicationDetail getCollegeDetailForAdmin(UUID collegeId) {
        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College application not found"));
        return loadDetail(college);
    }

    @Transactional(readOnly = true)
    public List<VerificationHistoryItem> getCollegeHistoryForAdmin(UUID collegeId) {
        if (!collegeRepository.existsById(collegeId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College application not found");
        }
        return historyRepository.findAllByCollegeIdOrderByCreatedAtDesc(collegeId)
                .stream()
                .map(VerificationHistoryItem::from)
                .toList();
    }

    @Transactional
    public CollegeApplicationDetail approveCollege(
            WolfyPrincipal adminPrincipal,
            UUID collegeId,
            String comments,
            String ipAddress) {
        return transitionCollegeStatus(
                adminPrincipal,
                collegeId,
                CollegeOnboardingStatus.VERIFIED,
                "APPROVED",
                normalizeOptional(comments) != null
                        ? comments.trim()
                        : "Institution verified for Wolfy registration. Swiggy serviceability remains independent.",
                ipAddress
        );
    }

    @Transactional
    public CollegeApplicationDetail rejectCollege(
            WolfyPrincipal adminPrincipal,
            UUID collegeId,
            String reason,
            String ipAddress) {
        return transitionCollegeStatus(
                adminPrincipal,
                collegeId,
                CollegeOnboardingStatus.REJECTED,
                "REJECTED",
                reason.trim(),
                ipAddress
        );
    }

    @Transactional
    public CollegeApplicationDetail requestMoreInformation(
            WolfyPrincipal adminPrincipal,
            UUID collegeId,
            String comments,
            String ipAddress) {
        return transitionCollegeStatus(
                adminPrincipal,
                collegeId,
                CollegeOnboardingStatus.NEEDS_MORE_INFORMATION,
                "REQUESTED_MORE_INFO",
                comments.trim(),
                ipAddress
        );
    }

    @Transactional
    public CollegeApplicationDetail transitionCollegeStatus(
            WolfyPrincipal adminPrincipal,
            UUID collegeId,
            CollegeOnboardingStatus targetStatus,
            String action,
            String feedback,
            String ipAddress) {

        User admin = userRepository.findById(adminPrincipal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Administrator account not found"));

        if (admin.getRole() != UserRole.PLATFORM_ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only platform administrators can review college registrations");
        }

        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College application not found"));

        CollegeOnboardingStatus previousStatus = college.getOnboardingStatus();
        college.setOnboardingStatus(targetStatus);
        college.setLatestFeedback(feedback);
        college.setReviewedAt(Instant.now());
        college.setReviewedBy(admin.getId());
        // Business Rule C: Approving Wolfy college registration NEVER changes Swiggy serviceabilityStatus.
        college = collegeRepository.save(college);

        recordHistory(
                college.getId(),
                admin.getId(),
                admin.getDisplayName(),
                admin.getEmail(),
                admin.getRole().name(),
                action,
                previousStatus,
                targetStatus,
                feedback
        );
        auditService.record(admin.getId(), "COLLEGE_" + action, admin.getEmail(), ipAddress,
                "College=" + college.getCampusCode() + ", prev=" + previousStatus + ", next=" + targetStatus);

        if (college.getContactEmail() != null && !college.getContactEmail().isBlank()) {
            emailDeliveryService.sendCollegeVerificationUpdateEmail(
                    college.getContactEmail(),
                    college.getAdminContactName(),
                    college.getName(),
                    targetStatus,
                    feedback
            );
        }

        return loadDetail(college);
    }

    public void recordServiceabilityUpdate(
            User admin,
            College college,
            CollegeServiceabilityStatus previousServiceability,
            CollegeServiceabilityStatus newServiceability,
            String ipAddress) {
        recordHistory(
                college.getId(),
                admin.getId(),
                admin.getDisplayName(),
                admin.getEmail(),
                admin.getRole().name(),
                "SERVICEABILITY_UPDATED",
                college.getOnboardingStatus(),
                college.getOnboardingStatus(),
                "Swiggy serviceability updated from " + previousServiceability + " to " + newServiceability
        );
        auditService.record(admin.getId(), "COLLEGE_SERVICEABILITY_UPDATED", admin.getEmail(), ipAddress,
                "College=" + college.getCampusCode() + ", serviceability=" + newServiceability);
    }

    private void validateDuplicateCollege(
            UUID excludingCollegeId,
            String campusCode,
            String collegeName,
            String city,
            String deliveryPoint) {

        if (campusCode != null && excludingCollegeId == null && collegeRepository.existsByCampusCodeIgnoreCase(campusCode)) {
            throw new ApiException(HttpStatus.CONFLICT, "CAMPUS_CODE_ALREADY_EXISTS",
                    "A college with this campus code is already registered");
        }

        // Multiple campuses/colleges may share an official email domain (e.g., iiib.ac.in),
        // and multi-campus universities in the same city with distinct campus codes and delivery points may coexist.
        boolean exactCampusExists = excludingCollegeId == null
                ? collegeRepository.existsByNameIgnoreCaseAndCityIgnoreCaseAndDeliveryPointIgnoreCase(
                        collegeName, city, deliveryPoint)
                : collegeRepository.existsByNameIgnoreCaseAndCityIgnoreCaseAndDeliveryPointIgnoreCaseAndIdNot(
                        collegeName, city, deliveryPoint, excludingCollegeId);
        if (exactCampusExists) {
            throw new ApiException(HttpStatus.CONFLICT, "COLLEGE_ALREADY_EXISTS",
                    "A college campus with this name, city, and delivery point is already registered with Wolfy");
        }
    }

    private College requireAssignedCollege(WolfyPrincipal principal) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_REGISTRATION_NOT_FOUND",
                    "No college registration is currently linked to your administrator account");
        }
        return collegeRepository.findById(principal.collegeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "Assigned college was not found"));
    }

    private CollegeApplicationDetail loadDetail(College college) {
        List<CollegeVerificationHistory> history = historyRepository.findAllByCollegeIdOrderByCreatedAtDesc(college.getId());
        return CollegeApplicationDetail.from(college, history);
    }

    private void recordHistory(
            UUID collegeId,
            UUID actorUserId,
            String actorName,
            String actorEmail,
            String actorRole,
            String action,
            CollegeOnboardingStatus previousStatus,
            CollegeOnboardingStatus newStatus,
            String comments) {
        CollegeVerificationHistory entry = new CollegeVerificationHistory();
        entry.setCollegeId(collegeId);
        entry.setActorUserId(actorUserId);
        entry.setActorName(actorName);
        entry.setActorEmail(actorEmail);
        entry.setActorRole(actorRole);
        entry.setAction(action);
        entry.setPreviousStatus(previousStatus);
        entry.setNewStatus(newStatus);
        entry.setComments(comments);
        historyRepository.save(entry);
    }

    private boolean matchesSearch(College college, String needle) {
        return contains(college.getName(), needle)
                || contains(college.getCampusCode(), needle)
                || contains(college.getCity(), needle)
                || contains(college.getState(), needle)
                || contains(college.getOfficialEmailDomain(), needle)
                || contains(college.getContactEmail(), needle);
    }

    private boolean contains(String field, String needle) {
        return field != null && field.toLowerCase(Locale.ROOT).contains(needle);
    }

    private String normalizeDomain(String domain) {
        if (domain == null || domain.isBlank()) {
            return null;
        }
        String cleaned = domain.trim().toLowerCase(Locale.ROOT);
        if (cleaned.startsWith("@")) {
            cleaned = cleaned.substring(1);
        }
        return cleaned;
    }

    private String normalizeCountry(String country) {
        if (country == null || country.isBlank()) {
            return "India";
        }
        return country.trim();
    }

    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}

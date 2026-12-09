package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.UserRepository;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class CollegeRegistrationAndVerificationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void collegeRegistrationValidationDuplicatePreventionAndVerificationLifecycle() throws Exception {
        String repToken = createAndLoginUser("rep." + UUID.randomUUID() + "@alpha.edu", "Prof. Ananya Rao", UserRole.COLLEGE_ADMIN);
        String otherRepToken = createAndLoginUser("rep2." + UUID.randomUUID() + "@beta.edu", "Dr. Vikram Sen", UserRole.COLLEGE_ADMIN);
        String studentToken = createAndLoginUser("student." + UUID.randomUUID() + "@alpha.edu", "Rohan Das", UserRole.STUDENT);
        String platformAdminToken = createAndLoginUser("padmin." + UUID.randomUUID() + "@wolfy.local", "Wolfy Reviewer", UserRole.PLATFORM_ADMIN);

        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String campusCode = "ALPHA-" + suffix;
        String domain = "alpha-" + suffix.toLowerCase() + ".ac.in";

        // 1. Validation rejects missing/invalid fields
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("collegeName", "A"),
                                Map.entry("campusCode", "!!"),
                                Map.entry("officialEmailDomain", "invalid-domain"),
                                Map.entry("officialContactEmail", "not-an-email"),
                                Map.entry("contactPhone", "123"),
                                Map.entry("addressLine", "1"),
                                Map.entry("city", ""),
                                Map.entry("state", ""),
                                Map.entry("pinCode", "1"),
                                Map.entry("country", ""),
                                Map.entry("websiteUrl", "ftp://bad.example"),
                                Map.entry("collegeType", ""),
                                Map.entry("affiliationDetails", "X"),
                                Map.entry("deliveryPoint", ""),
                                Map.entry("adminContactName", "A")
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.fields.websiteUrl").exists())
                .andExpect(jsonPath("$.fields.officialEmailDomain").exists());

        // 2. Valid college registration starts PENDING_REVIEW and UNSERVICED
        Map<String, Object> validPayload = buildCollegePayload("Alpha Institute of Engineering", campusCode, domain, "Salem", "Tamil Nadu");

        MvcResult createdResult = mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.registrationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"))
                .andExpect(jsonPath("$.history[0].action").value("SUBMITTED"))
                .andReturn();

        String collegeId = objectMapper.readTree(createdResult.getResponse().getContentAsString()).get("id").asText();

        // 3. Duplicate prevention: same rep cannot submit another college; duplicate campus code or exact same campus is rejected
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload("Second College", "SECOND-" + suffix, "second-" + suffix.toLowerCase() + ".edu", "Madurai", "Tamil Nadu"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("COLLEGE_ALREADY_REGISTERED"));

        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + otherRepToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload("Beta College", campusCode, "beta-" + suffix.toLowerCase() + ".edu", "Erode", "Tamil Nadu"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("CAMPUS_CODE_ALREADY_EXISTS"));

        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + otherRepToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload("Alpha Institute of Engineering", "ALPHA2-" + suffix, "alpha2-" + suffix.toLowerCase() + ".ac.in", "Salem", "Tamil Nadu"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("COLLEGE_ALREADY_EXISTS"));

        // 4. Unauthorized users cannot approve, reject, or access admin college review endpoints
        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/approve")
                        .header("Authorization", "Bearer " + repToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/approve")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/colleges"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/colleges/my-registration")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());

        // Public colleges endpoint must NOT expose sensitive institutional details
        mockMvc.perform(get("/api/v1/public/colleges"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("AICTE & UGC"))))
                .andExpect(content().string(not(containsString("+91 9443322110"))));

        // 5. Platform admin requests additional information
        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/request-information")
                        .header("Authorization", "Bearer " + platformAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("comments", "Please confirm official AICTE recognition number."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("NEEDS_MORE_INFORMATION"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"))
                .andExpect(jsonPath("$.latestFeedback").value("Please confirm official AICTE recognition number."));

        // 6. College admin views status + feedback and resubmits updated application
        mockMvc.perform(get("/api/v1/colleges/my-registration")
                        .header("Authorization", "Bearer " + repToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("NEEDS_MORE_INFORMATION"))
                .andExpect(jsonPath("$.latestFeedback").value("Please confirm official AICTE recognition number."));

        Map<String, Object> updatePayload = new HashMap<>(buildCollegePayload(
                "Alpha Institute of Engineering", campusCode, domain, "Salem", "Tamil Nadu"));
        updatePayload.put("affiliationDetails", "AICTE File #TN-2026-998 & Anna University Affiliated");
        updatePayload.put("resubmit", true);
        updatePayload.put("resubmissionNotes", "Added verified AICTE file number.");

        mockMvc.perform(put("/api/v1/colleges/my-registration")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatePayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.resubmissionCount").value(1))
                .andExpect(jsonPath("$.history[0].action").value("RESUBMITTED"));

        // 7. Reject requires mandatory reason
        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/reject")
                        .header("Authorization", "Bearer " + platformAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/reject")
                        .header("Authorization", "Bearer " + platformAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Delivery gate coordinates incomplete."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("REJECTED"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"));

        // College admin resubmits from REJECTED
        updatePayload.put("deliveryPoint", "Main East Gate Security Desk");
        updatePayload.put("resubmissionNotes", "Clarified East Gate delivery point.");
        mockMvc.perform(put("/api/v1/colleges/my-registration")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatePayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.resubmissionCount").value(2));

        // 8. Platform admin approves college -> VERIFIED, while Swiggy serviceability remains UNSERVICED!
        mockMvc.perform(post("/api/v1/admin/colleges/" + collegeId + "/approve")
                        .header("Authorization", "Bearer " + platformAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("comments", "Institution credentials verified."))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"))
                .andExpect(jsonPath("$.reviewedBy").isNotEmpty());

        // Cannot resubmit once VERIFIED
        mockMvc.perform(put("/api/v1/colleges/my-registration")
                        .header("Authorization", "Bearer " + repToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updatePayload)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("RESUBMISSION_NOT_ALLOWED"));

        // 9. Cross-college isolation: otherRep registers Beta College and cannot access Alpha College
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + otherRepToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload(
                                "Beta College of Science", "BETA-" + suffix, "beta-" + suffix.toLowerCase() + ".edu", "Erode", "Tamil Nadu"))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/college-admin/colleges/" + collegeId)
                        .header("Authorization", "Bearer " + otherRepToken))
                .andExpect(status().isForbidden());

        // 10. Audit history and search/filter on Platform Admin API
        MvcResult historyResult = mockMvc.perform(get("/api/v1/admin/colleges/" + collegeId + "/history")
                        .header("Authorization", "Bearer " + platformAdminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode historyArray = objectMapper.readTree(historyResult.getResponse().getContentAsString());
        assertThat(historyArray.size()).isEqualTo(6);
        assertThat(historyArray.get(0).get("action").asText()).isEqualTo("APPROVED");
        assertThat(historyArray.get(0).get("previousStatus").asText()).isEqualTo("PENDING_REVIEW");
        assertThat(historyArray.get(0).get("newStatus").asText()).isEqualTo("VERIFIED");

        mockMvc.perform(get("/api/v1/admin/colleges")
                        .param("status", "VERIFIED")
                        .param("q", "Alpha")
                        .header("Authorization", "Bearer " + platformAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statistics.verified").isNumber())
                .andExpect(jsonPath("$.colleges[0].campusCode").value(campusCode));
    }

    @Test
    void sharedEmailDomainCampusesCoexistWithStrictAdminAndStudentIsolation() throws Exception {
        String bhopalAdminToken = createAndLoginUser("bhopal.admin." + UUID.randomUUID() + "@iiib.ac.in", "Bhopal Admin", UserRole.COLLEGE_ADMIN);
        String bangaloreAdminToken = createAndLoginUser("blr.admin." + UUID.randomUUID() + "@iiib.ac.in", "Bangalore Admin", UserRole.COLLEGE_ADMIN);
        String secondCampusAdminToken = createAndLoginUser("north.admin." + UUID.randomUUID() + "@iiib.ac.in", "Bhopal North Admin", UserRole.COLLEGE_ADMIN);
        String platformAdminToken = createAndLoginUser("padmin2." + UUID.randomUUID() + "@wolfy.local", "Wolfy Approver", UserRole.PLATFORM_ADMIN);

        // Two distinct colleges sharing the exact same official email domain iiib.ac.in
        MvcResult bhopalReg = mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + bhopalAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload(
                                "Indian Institute Of Bhopal", "IIIT-BHOPAL", "iiib.ac.in", "Bhopal", "Madhya Pradesh"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.officialEmailDomain").value("iiib.ac.in"))
                .andExpect(jsonPath("$.registrationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"))
                .andReturn();

        MvcResult bangaloreReg = mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + bangaloreAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload(
                                "Indian Institute Of Bangalore", "IIIT-BANGALORE", "iiib.ac.in", "Bangalore", "Karnataka"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.officialEmailDomain").value("iiib.ac.in"))
                .andExpect(jsonPath("$.registrationStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"))
                .andReturn();

        UUID bhopalId = UUID.fromString(objectMapper.readTree(bhopalReg.getResponse().getContentAsString()).get("id").asText());
        UUID bangaloreId = UUID.fromString(objectMapper.readTree(bangaloreReg.getResponse().getContentAsString()).get("id").asText());

        // Same campus code must still be rejected
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + secondCampusAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload(
                                "Indian Institute Of Bhopal North", "IIIT-BHOPAL", "iiib.ac.in", "Bhopal", "Madhya Pradesh"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("CAMPUS_CODE_ALREADY_EXISTS"));

        // Exact duplicate campus (same name + city + deliveryPoint) must be rejected
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + secondCampusAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildCollegePayload(
                                "Indian Institute Of Bhopal", "IIIT-BHOPAL-DUP", "iiib.ac.in", "Bhopal", "Madhya Pradesh"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("COLLEGE_ALREADY_EXISTS"));

        // Another legitimate campus in the same city with a distinct delivery point & campus code succeeds
        Map<String, Object> northCampusPayload = buildCollegePayload(
                "Indian Institute Of Bhopal", "IIIT-BHOPAL-NORTH", "iiib.ac.in", "Bhopal", "Madhya Pradesh");
        northCampusPayload.put("deliveryPoint", "North Hostel Gate");
        mockMvc.perform(post("/api/v1/colleges/register")
                        .header("Authorization", "Bearer " + secondCampusAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(northCampusPayload)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.campusCode").value("IIIT-BHOPAL-NORTH"));

        // Student with @iiib.ac.in enrolled explicitly in Indian Institute Of Bhopal
        MvcResult studentReg = mockMvc.perform(post("/api/v1/auth/register/student")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Megha Sharma",
                                "email", "megha." + UUID.randomUUID() + "@iiib.ac.in",
                                "password", "WolfySecure123!",
                                "collegeId", bhopalId,
                                "studentIdCode", "IIIB-2026-042",
                                "phoneNumber", "+91 9811223344"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.college.id").value(bhopalId.toString()))
                .andReturn();
        UUID bhopalStudentId = UUID.fromString(objectMapper.readTree(studentReg.getResponse().getContentAsString())
                .get("user").get("id").asText());

        // Cross-college isolation: Bangalore admin cannot view Bhopal college or verify Bhopal's @iiib.ac.in student
        mockMvc.perform(get("/api/v1/college-admin/colleges/" + bhopalId)
                        .header("Authorization", "Bearer " + bangaloreAdminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + bangaloreId + "/students/" + bhopalStudentId + "/verification")
                        .header("Authorization", "Bearer " + bangaloreAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("collegeVerified", true))))
                .andExpect(status().isForbidden());

        // Bhopal admin CAN verify their own enrolled student
        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + bhopalId + "/students/" + bhopalStudentId + "/verification")
                        .header("Authorization", "Bearer " + bhopalAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("collegeVerified", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.collegeVerified").value(true))
                .andExpect(jsonPath("$.college.id").value(bhopalId.toString()));

        // Platform admin approves Bhopal -> VERIFIED, while Swiggy serviceability remains UNSERVICED
        mockMvc.perform(post("/api/v1/admin/colleges/" + bhopalId + "/approve")
                        .header("Authorization", "Bearer " + platformAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("comments", "Verified Bhopal campus"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.registrationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("UNSERVICED"));
    }

    private Map<String, Object> buildCollegePayload(
            String collegeName,
            String campusCode,
            String domain,
            String city,
            String state) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("collegeName", collegeName);
        payload.put("campusCode", campusCode);
        payload.put("officialEmailDomain", domain);
        payload.put("officialContactEmail", "office@" + domain);
        payload.put("contactPhone", "+91 9443322110");
        payload.put("addressLine", "14 University Campus Road");
        payload.put("city", city);
        payload.put("state", state);
        payload.put("pinCode", "636011");
        payload.put("country", "India");
        payload.put("websiteUrl", "https://www." + domain);
        payload.put("collegeType", "Engineering & Technology");
        payload.put("affiliationDetails", "AICTE & UGC Approved");
        payload.put("deliveryPoint", "Main Academic Gate");
        payload.put("adminContactName", "Prof. Ananya Rao");
        payload.put("adminDesignation", "Dean of Student Affairs");
        return payload;
    }

    private String createAndLoginUser(String email, String name, UserRole role) throws Exception {
        User user = new User();
        user.setEmail(email);
        user.setDisplayName(name);
        user.setRole(role);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Campus Administrator");
        }
        userRepository.save(user);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfySecure123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
}

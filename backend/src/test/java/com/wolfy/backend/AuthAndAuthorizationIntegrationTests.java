package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.service.EmailDeliveryService;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
class AuthAndAuthorizationIntegrationTests {

    private static final UUID IIIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111101");
    private static final UUID NIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111102");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @MockitoSpyBean
    private EmailDeliveryService emailDeliveryService;

    @Test
    void publicCollegesEndpointExposesSeededCampusesWithUnservicedStatus() throws Exception {
        mockMvc.perform(get("/api/v1/public/colleges"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].serviceabilityStatus").value("UNSERVICED"));
    }

    @Test
    void studentRegistrationVerificationLoginRefreshLogoutAndSelfScopingFlow() throws Exception {
        String email = "student.a." + UUID.randomUUID() + "@iiitt.ac.in";
        String otherEmail = "student.b." + UUID.randomUUID() + "@nitt.edu";

        // 1. Validation rejects weak password
        mockMvc.perform(post("/api/v1/auth/register/student")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Aarav Kumar",
                                "email", email,
                                "password", "weakpass",
                                "collegeId", IIIT_TRICHY_ID,
                                "studentIdCode", "2024BCS001",
                                "phoneNumber", "+91 9876543210"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("WEAK_PASSWORD"));

        // 2. Register student A
        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register/student")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Aarav Kumar",
                                "email", email,
                                "password", "WolfyPass123!",
                                "collegeId", IIIT_TRICHY_ID,
                                "studentIdCode", "2024BCS001",
                                "phoneNumber", "+91 9876543210"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("STUDENT"))
                .andExpect(jsonPath("$.user.accountStatus").value("PENDING_VERIFICATION"))
                .andExpect(jsonPath("$.user.emailVerified").value(false))
                .andExpect(jsonPath("$.emailVerificationRequired").value(true))
                .andReturn();

        UUID studentAId = UUID.fromString(objectMapper.readTree(regResult.getResponse().getContentAsString())
                .get("user").get("id").asText());

        // Verify password stored using BCrypt
        User storedStudentA = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertThat(storedStudentA.getPasswordHash()).startsWith("$2");
        assertThat(passwordEncoder.matches("WolfyPass123!", storedStudentA.getPasswordHash())).isTrue();

        ArgumentCaptor<String> tokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailDeliveryService, atLeastOnce()).sendVerificationEmail(anyString(), anyString(), tokenCaptor.capture());
        String initialVerificationToken = tokenCaptor.getValue();

        // 3. Login before verification must fail
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfyPass123!"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("EMAIL_NOT_VERIFIED"));

        // 4. Verify email
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", initialVerificationToken))))
                .andExpect(status().isOk());

        // Reusing verification token must fail
        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", initialVerificationToken))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("EXPIRED_VERIFICATION_TOKEN"));

        // 5. Wrong password fails
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WrongPass999!"
                        ))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("INVALID_CREDENTIALS"));

        // 6. Login succeeds with JWT + refresh token
        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .header("User-Agent", "Mozilla/5.0 Chrome Windows")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfyPass123!",
                                "deviceLabel", "Campus Laptop"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andExpect(jsonPath("$.user.accountStatus").value("ACTIVE"))
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String accessToken = loginJson.get("accessToken").asText();
        String refreshToken = loginJson.get("refreshToken").asText();

        // 7. Student can access own data and update profile
        mockMvc.perform(get("/api/v1/students/me/profile")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(studentAId.toString()));

        mockMvc.perform(get("/api/v1/students/" + studentAId + "/profile")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk());

        // 8. Register student B -> student A cannot access student B's profile
        MvcResult regBResult = mockMvc.perform(post("/api/v1/auth/register/student")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Diya Nair",
                                "email", otherEmail,
                                "password", "WolfyPass123!",
                                "collegeId", NIT_TRICHY_ID,
                                "studentIdCode", "2024NITT099",
                                "phoneNumber", "+91 9123456780"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String studentBId = objectMapper.readTree(regBResult.getResponse().getContentAsString())
                .get("user").get("id").asText();

        mockMvc.perform(get("/api/v1/students/" + studentBId + "/profile")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());

        // Student cannot access college admin or platform admin endpoints
        mockMvc.perform(get("/api/v1/college-admin/dashboard")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/platform-admin/dashboard")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isForbidden());

        // 9. Sessions list + refresh token rotation + reuse detection
        mockMvc.perform(get("/api/v1/auth/sessions")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].deviceLabel").value("Campus Laptop"))
                .andExpect(jsonPath("$[0].current").value(true));

        MvcResult refreshResult = mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode refreshedJson = objectMapper.readTree(refreshResult.getResponse().getContentAsString());
        String rotatedAccessToken = refreshedJson.get("accessToken").asText();

        // Replay of old refresh token revokes the entire token family
        mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("REFRESH_TOKEN_REVOKED"));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + rotatedAccessToken))
                .andExpect(status().isUnauthorized());

        // 10. Re-login and logout revokes session immediately
        MvcResult relogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfyPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String newAccessToken = objectMapper.readTree(relogin.getResponse().getContentAsString()).get("accessToken").asText();

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + newAccessToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + newAccessToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void forgotAndResetPasswordUpdatesHashAndRevokesExistingSessions() throws Exception {
        String email = "reset.user." + UUID.randomUUID() + "@iiitt.ac.in";
        registerAndVerifyStudent("Reset Student", email, IIIT_TRICHY_ID, "RST-" + UUID.randomUUID().toString().substring(0, 6));

        MvcResult loginResult = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfyPass123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String activeTokenBeforeReset = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(post("/api/v1/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email))))
                .andExpect(status().isOk());

        ArgumentCaptor<String> resetTokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailDeliveryService, atLeastOnce()).sendPasswordResetEmail(anyString(), anyString(), resetTokenCaptor.capture());
        String rawResetToken = resetTokenCaptor.getValue();

        mockMvc.perform(post("/api/v1/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "token", rawResetToken,
                                "newPassword", "NewWolfyPass456!"
                        ))))
                .andExpect(status().isOk());

        // Old session token is immediately invalidated after password reset
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + activeTokenBeforeReset))
                .andExpect(status().isUnauthorized());

        // Old password fails, new password succeeds
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfyPass123!"
                        ))))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "NewWolfyPass456!"
                        ))))
                .andExpect(status().isOk());
    }

    @Test
    void collegeAdminCanOnlyAccessAssignedCollegeDataAndPlatformAdminControlsPlatform() throws Exception {
        String campusCode = "TESTCAMPUS-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String adminEmail = "dean." + UUID.randomUUID() + "@testcollege.edu";

        MvcResult regResult = mockMvc.perform(post("/api/v1/auth/register/college-admin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("name", "Dr. Meera Iyer"),
                                Map.entry("officialEmail", adminEmail),
                                Map.entry("password", "CollegeAdmin123!"),
                                Map.entry("phoneNumber", "+91 9988776655"),
                                Map.entry("designation", "Dean of Student Welfare"),
                                Map.entry("collegeName", "Test Institute of Technology"),
                                Map.entry("campusCode", campusCode),
                                Map.entry("city", "Coimbatore"),
                                Map.entry("state", "Tamil Nadu"),
                                Map.entry("deliveryPoint", "North Hostel Gate"),
                                Map.entry("officialEmailDomain", "testcollege.edu")
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("COLLEGE_ADMIN"))
                .andExpect(jsonPath("$.user.college.onboardingStatus").value("PENDING_REVIEW"))
                .andExpect(jsonPath("$.user.college.serviceabilityStatus").value("UNSERVICED"))
                .andReturn();

        UUID assignedCollegeId = UUID.fromString(objectMapper.readTree(regResult.getResponse().getContentAsString())
                .get("user").get("college").get("id").asText());

        ArgumentCaptor<String> verifyCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailDeliveryService, atLeastOnce()).sendVerificationEmail(anyString(), anyString(), verifyCaptor.capture());

        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", verifyCaptor.getValue()))))
                .andExpect(status().isOk());

        MvcResult adminLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", adminEmail,
                                "password", "CollegeAdmin123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String collegeAdminToken = objectMapper.readTree(adminLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        // Enroll one student in assigned college and one student in another college
        UUID ownStudentId = registerAndVerifyStudent(
                "Own Campus Student",
                "own." + UUID.randomUUID() + "@testcollege.edu",
                assignedCollegeId,
                "OWN-101");
        UUID foreignStudentId = registerAndVerifyStudent(
                "Foreign Campus Student",
                "foreign." + UUID.randomUUID() + "@iiitt.ac.in",
                IIIT_TRICHY_ID,
                "FOR-" + UUID.randomUUID().toString().substring(0, 5));

        // Own college dashboard & student verification succeed
        mockMvc.perform(get("/api/v1/college-admin/dashboard")
                        .header("Authorization", "Bearer " + collegeAdminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.college.id").value(assignedCollegeId.toString()))
                .andExpect(jsonPath("$.totalStudents").value(1));

        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + assignedCollegeId + "/students/" + ownStudentId + "/verification")
                        .header("Authorization", "Bearer " + collegeAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("collegeVerified", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.collegeVerified").value(true));

        // Accessing another college or another college's student is forbidden
        mockMvc.perform(get("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID)
                        .header("Authorization", "Bearer " + collegeAdminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + assignedCollegeId + "/students/" + foreignStudentId + "/verification")
                        .header("Authorization", "Bearer " + collegeAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("collegeVerified", true))))
                .andExpect(status().isForbidden());

        // College admin cannot access Platform Admin dashboard
        mockMvc.perform(get("/api/v1/platform-admin/dashboard")
                        .header("Authorization", "Bearer " + collegeAdminToken))
                .andExpect(status().isForbidden());

        // Platform admin login and role-protected actions
        String platformAdminEmail = "platform." + UUID.randomUUID() + "@wolfy.local";
        User platformAdmin = new User();
        platformAdmin.setEmail(platformAdminEmail);
        platformAdmin.setDisplayName("Wolfy Lead Admin");
        platformAdmin.setRole(UserRole.PLATFORM_ADMIN);
        platformAdmin.setPasswordHash(passwordEncoder.encode("PlatformRoot123!"));
        platformAdmin.setAccountStatus(AccountStatus.ACTIVE);
        platformAdmin.setEmailVerified(true);
        platformAdmin.setEmailVerifiedAt(Instant.now());
        platformAdmin.setCollegeVerified(true);
        userRepository.save(platformAdmin);

        MvcResult platformLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", platformAdminEmail,
                                "password", "PlatformRoot123!"
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String platformToken = objectMapper.readTree(platformLogin.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/v1/platform-admin/dashboard")
                        .header("Authorization", "Bearer " + platformToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalColleges").isNumber());

        mockMvc.perform(patch("/api/v1/platform-admin/colleges/" + assignedCollegeId + "/status")
                        .header("Authorization", "Bearer " + platformToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "onboardingStatus", "APPROVED",
                                "serviceabilityStatus", "PENDING_SWIGGY_REVIEW"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingStatus").value("APPROVED"))
                .andExpect(jsonPath("$.serviceabilityStatus").value("PENDING_SWIGGY_REVIEW"));

        // Suspending a student immediately blocks their login and active sessions
        mockMvc.perform(patch("/api/v1/platform-admin/users/" + ownStudentId + "/status")
                        .header("Authorization", "Bearer " + platformToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("accountStatus", "SUSPENDED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountStatus").value("SUSPENDED"));

        User suspendedStudent = userRepository.findById(ownStudentId).orElseThrow();
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", suspendedStudent.getEmail(),
                                "password", "WolfyPass123!"
                        ))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("ACCOUNT_SUSPENDED"));

        // Session deletion cross-user check
        MvcResult platformSessions = mockMvc.perform(get("/api/v1/auth/sessions")
                        .header("Authorization", "Bearer " + platformToken))
                .andExpect(status().isOk())
                .andReturn();
        String platformSessionId = objectMapper.readTree(platformSessions.getResponse().getContentAsString())
                .get(0).get("id").asText();

        mockMvc.perform(delete("/api/v1/auth/sessions/" + platformSessionId)
                        .header("Authorization", "Bearer " + collegeAdminToken))
                .andExpect(status().isForbidden());
    }

    private UUID registerAndVerifyStudent(String name, String email, UUID collegeId, String studentIdCode) throws Exception {
        MvcResult reg = mockMvc.perform(post("/api/v1/auth/register/student")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", name,
                                "email", email,
                                "password", "WolfyPass123!",
                                "collegeId", collegeId,
                                "studentIdCode", studentIdCode,
                                "phoneNumber", "+91 9876543210"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        ArgumentCaptor<String> captor = ArgumentCaptor.forClass(String.class);
        verify(emailDeliveryService, atLeastOnce()).sendVerificationEmail(anyString(), anyString(), captor.capture());

        mockMvc.perform(post("/api/v1/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", captor.getValue()))))
                .andExpect(status().isOk());

        return UUID.fromString(objectMapper.readTree(reg.getResponse().getContentAsString())
                .get("user").get("id").asText());
    }
}

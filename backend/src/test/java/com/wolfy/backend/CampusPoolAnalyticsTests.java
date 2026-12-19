
package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.CampusSlotInterestRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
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

/**
 * Integration tests for Phase 6: Campus Pool, Student Demand Collection & Analytics.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CampusPoolAnalyticsTests {

    private static final UUID IIIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111101");

    private static final UUID NIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111102");

    private static final ZoneId INDIA_ZONE =
            ZoneId.of("Asia/Kolkata");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private CampusSlotInterestRepository interestRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void separatesOrdersFromInterestsEnforcesPrivacyExcludesCancelledAndSeparatesOffSlotDemand()
            throws Exception {

        User studentA = createActiveUser(
                "pool.stA." + UUID.randomUUID() + "@iiitt.ac.in",
                "Pool Alice Secret",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                true);

        User studentB = createActiveUser(
                "pool.stB." + UUID.randomUUID() + "@iiitt.ac.in",
                "Pool Bob Secret",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                true);

        User iiitAdmin = createActiveUser(
                "pool.adm1." + UUID.randomUUID() + "@iiitt.ac.in",
                "IIIT Pool Admin",
                UserRole.COLLEGE_ADMIN,
                IIIT_TRICHY_ID,
                true);

        User nitAdmin = createActiveUser(
                "pool.adm2." + UUID.randomUUID() + "@nitt.edu",
                "NIT Pool Admin",
                UserRole.COLLEGE_ADMIN,
                NIT_TRICHY_ID,
                true);

        User platformAdmin = createActiveUser(
                "pool.plat." + UUID.randomUUID() + "@wolfy.app",
                "Platform Pool Admin",
                UserRole.PLATFORM_ADMIN,
                null,
                true);

        String jwtA = login(studentA.getEmail());
        String jwtB = login(studentB.getEmail());
        String jwtIiitAdmin = login(iiitAdmin.getEmail());
        String jwtNitAdmin = login(nitAdmin.getEmail());
        String jwtPlatform = login(platformAdmin.getEmail());

        LocalDate targetDate = LocalDate.now(INDIA_ZONE).plusDays(6);

        // 1. Fetch initial pool on targetDate.
        // Lunch and Evening must be open with zero interest and no minimums.

        MvcResult initPoolRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/pool")
                                .param("date", targetDate.toString())
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scheduledSlots.length()").isNotEmpty())
                .andReturn();

        JsonNode initPool = objectMapper.readTree(
                initPoolRes.getResponse().getContentAsString());

        JsonNode lunchPool = findPoolSlot(
                initPool.get("scheduledSlots"),
                "LUNCH_DEFAULT");

        JsonNode eveningPool = findPoolSlot(
                initPool.get("scheduledSlots"),
                "EVENING_DEFAULT");

        assertThat(lunchPool.get("noMinimumRequired").asBoolean()).isTrue();
        assertThat(lunchPool.get("openForOrdering").asBoolean()).isTrue();
        assertThat(lunchPool.get("planningInterestCount").asLong()).isEqualTo(0L);

        String lunchSlotId = lunchPool.get("slotId").asText();
        String eveningSlotId = eveningPool.get("slotId").asText();
        String pickupId = lunchPool.get("pickupPointId").asText();
        String offSlotId = initPool
                .get("flexibleOffSlotPool")
                .get("slotId")
                .asText();

        // 2. Student B submits planning interest twice on Lunch.
        // The second submission updates the existing interest instead of
        // creating a duplicate row.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/interests")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "targetDate", targetDate.toString(),
                                        "preferredCategory", "Biryani",
                                        "note", "First choice"))))
                .andExpect(status().isOk());

        MvcResult updatedInterestRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/interests")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "targetDate", targetDate.toString(),
                                        "preferredCategory", "Healthy",
                                        "note", "Updated choice"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredCategory").value("Healthy"))
                .andReturn();

        String interestBId = objectMapper
                .readTree(updatedInterestRes.getResponse().getContentAsString())
                .get("id")
                .asText();

        assertThat(
                interestRepository.countByCollegeIdAndSlotIdAndTargetDate(
                        IIIT_TRICHY_ID,
                        UUID.fromString(lunchSlotId),
                        targetDate))
                .isEqualTo(1L);

        // Student A cannot withdraw Student B's interest.

        mockMvc.perform(
                        delete("/api/v1/campus-ordering/interests/" + interestBId)
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());

        // 3. Student A places a scheduled Evening order below ₹2,000
        // without expressing Evening planning interest.
        // Student A also places a Lunch order and cancels it.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", eveningSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "targetDeliveryDate", targetDate.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)),
                                        "userConfirmed", true))))
                .andExpect(status().isOk());

        MvcResult cancelledOrderRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "targetDeliveryDate", targetDate.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "mdt-2", "quantity", 1)),
                                        "userConfirmed", true))))
                .andExpect(status().isOk())
                .andReturn();

        String cancelledOrderId = objectMapper
                .readTree(cancelledOrderRes.getResponse().getContentAsString())
                .get("id")
                .asText();

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders/"
                                + cancelledOrderId
                                + "/cancel")
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        // 4. Student B quotes a ₹440 Flexible Off-Slot food order.
        //
        // A quote is a calculation, so HTTP 200 is correct.
        // However, validForRequest must be false because ₹440 is not
        // strictly above the individual ₹2,000 food subtotal threshold.

        String flexQuotePayload = objectMapper.writeValueAsString(Map.of(
                "slotId", offSlotId,
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", targetDate.toString(),
                "requestedStartTime", "15:00:00",
                "requestedEndTime", "16:30:00",
                "items", List.of(
                        Map.of("itemId", "msc-2", "quantity", 2))));

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/quote")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexQuotePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validForRequest").value(false))
                .andExpect(jsonPath("$.itemSubtotalInr").value(440.00))
                .andExpect(jsonPath("$.eligibleOrderValueInr").value(440.00))
                .andExpect(jsonPath("$.currentCombinedDemandInr").value(0.00))
                .andExpect(jsonPath("$.projectedCombinedDemandInr").value(440.00))
                .andExpect(jsonPath("$.thresholdSignalReached").value(false));

        // Student B's ₹440 submission is rejected even if other demand exists.
        // The scheduled Evening order and the cancelled Lunch order do not
        // contribute to Student B's Flexible Off-Slot individual eligibility.

        String flexSubmitPayload = objectMapper.writeValueAsString(Map.of(
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", targetDate.toString(),
                "requestedStartTime", "15:00:00",
                "requestedEndTime", "16:30:00",
                "studentNote", "Campus Pool individual eligibility test",
                "userConfirmed", true,
                "items", List.of(
                        Map.of("itemId", "msc-2", "quantity", 2))));

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFF_SLOT_MINIMUM_NOT_MET"));

        // 5. Inspect Student A's Campus Pool on targetDate.
        //
        // Lunch: no confirmed orders (cancelled excluded), one planning interest.
        // Evening: one confirmed scheduled order of ₹95, no planning interest.
        // Flexible Off-Slot: zero eligible demand and zero eligible participants.
        // Student B's name and email must never be exposed.

        MvcResult poolCheckRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/pool")
                                .param("date", targetDate.toString())
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("Pool Bob Secret"))))
                .andExpect(content().string(not(containsString(studentB.getEmail()))))
                .andExpect(jsonPath("$.flexibleOffSlotPool.combinedOffSlotDemandInr")
                        .value(0.00))
                .andExpect(jsonPath("$.flexibleOffSlotPool.illustrativeThresholdInr")
                        .value(2000.00))
                .andExpect(jsonPath("$.flexibleOffSlotPool.remainingToThresholdInr")
                        .value(2000.00))
                .andExpect(jsonPath("$.flexibleOffSlotPool.participatingStudentsCount")
                        .value(0))
                .andReturn();

        JsonNode poolCheck = objectMapper.readTree(
                poolCheckRes.getResponse().getContentAsString());

        JsonNode lunchAfter = findPoolSlot(
                poolCheck.get("scheduledSlots"),
                "LUNCH_DEFAULT");

        JsonNode eveningAfter = findPoolSlot(
                poolCheck.get("scheduledSlots"),
                "EVENING_DEFAULT");

        assertThat(lunchAfter.get("confirmedOrdersCount").asLong()).isEqualTo(0L);
        assertThat(lunchAfter.get("planningInterestCount").asLong()).isEqualTo(1L);

        assertThat(eveningAfter.get("confirmedOrdersCount").asLong()).isEqualTo(1L);
        assertThat(eveningAfter.get("aggregateOrderValueInr").asDouble()).isEqualTo(95.0);
        assertThat(eveningAfter.get("planningInterestCount").asLong()).isEqualTo(0L);

        // Student B withdraws their own planning interest cleanly.

        mockMvc.perform(
                        delete("/api/v1/campus-ordering/interests/" + interestBId)
                                .header("Authorization", "Bearer " + jwtB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.withdrawn").value(true));

        assertThat(
                interestRepository.countByCollegeIdAndSlotIdAndTargetDate(
                        IIIT_TRICHY_ID,
                        UUID.fromString(lunchSlotId),
                        targetDate))
                .isEqualTo(0L);

        // 6. College Admin Analytics and Cross-College Isolation.
        //
        // Only the ₹95 scheduled Evening order is confirmed.
        // No Flexible Off-Slot request was accepted.

        mockMvc.perform(
                        get("/api/v1/college-admin/campus-pool/analytics")
                                .param("date", targetDate.toString())
                                .header("Authorization", "Bearer " + jwtIiitAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.todayConfirmedOrdersCount").value(1))
                .andExpect(jsonPath("$.todayConfirmedOrderValueInr").value(95.00))
                .andExpect(jsonPath("$.todayOffSlotPool.combinedOffSlotDemandInr")
                        .value(0.00));

        // NIT Admin cannot read IIIT Trichy analytics.

        mockMvc.perform(
                        get("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/campus-pool/analytics")
                                .header("Authorization", "Bearer " + jwtNitAdmin))
                .andExpect(status().isForbidden());

        // A student cannot read college admin or platform admin analytics.

        mockMvc.perform(
                        get("/api/v1/college-admin/campus-pool/analytics")
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());

        mockMvc.perform(
                        get("/api/v1/platform-admin/campus-pool/analytics")
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());

        // 7. Platform Admin Analytics aggregates across colleges.

        mockMvc.perform(
                        get("/api/v1/platform-admin/campus-pool/analytics")
                                .header("Authorization", "Bearer " + jwtPlatform))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCollegesCount").isNumber())
                .andExpect(jsonPath("$.activeCampusDeliverySlotsCount").isNumber())
                .andExpect(jsonPath("$.collegeActivity.length()").isNotEmpty());
    }

    private JsonNode findPoolSlot(JsonNode arr, String slotCode) {

        for (JsonNode n : arr) {
            if (slotCode.equals(n.get("slotCode").asText())) {
                return n;
            }
        }

        throw new AssertionError("Pool slot not found: " + slotCode);
    }

    private User createActiveUser(
            String email,
            String displayName,
            UserRole role,
            UUID collegeId,
            boolean collegeVerified) {

        College college = collegeId == null
                ? null
                : collegeRepository.findById(collegeId).orElseThrow();

        if (college != null
                && college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {

            college.setOnboardingStatus(CollegeOnboardingStatus.VERIFIED);
            college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
            college = collegeRepository.save(college);
        }

        User user = new User();

        user.setEmail(email);
        user.setDisplayName(displayName);
        user.setRole(role);
        user.setCollege(college);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        user.setCollegeVerified(collegeVerified);

        if (role == UserRole.STUDENT) {
            user.setStudentIdCode(
                    "PL-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Campus Analytics Admin");
        }

        return userRepository.save(user);
    }

    private String login(String email) throws Exception {

        MvcResult result = mockMvc.perform(
                        post("/api/v1/auth/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "email", email,
                                        "password", "WolfySecure123!"))))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper
                .readTree(result.getResponse().getContentAsString())
                .get("accessToken")
                .asText();
    }
}

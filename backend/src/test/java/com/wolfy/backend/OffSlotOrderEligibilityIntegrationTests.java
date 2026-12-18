package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.FlexibleOffSlotRequestStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.FlexibleOffSlotRequestRepository;
import com.wolfy.backend.repository.UserRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Integration tests for Phase 8: Flexible Off-Slot Campus Delivery.
 */
@SpringBootTest
@AutoConfigureMockMvc
class OffSlotOrderEligibilityIntegrationTests {

    private static final UUID IIIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111101");
    private static final UUID NIT_TRICHY_ID = UUID.fromString("11111111-1111-4111-8111-111111111102");
    private static final ZoneId INDIA_ZONE = ZoneId.of("Asia/Kolkata");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private FlexibleOffSlotRequestRepository flexibleRequestRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void scheduledOrdersHaveNoMinimumAndCancelledOrdersNeverAffectOthersOffSlotEligibility() throws Exception {
        User studentA = createActiveUser("elig.a." + UUID.randomUUID() + "@iiitt.ac.in", "Elig A", UserRole.STUDENT, IIIT_TRICHY_ID);
        User studentB = createActiveUser("elig.b." + UUID.randomUUID() + "@iiitt.ac.in", "Elig B", UserRole.STUDENT, IIIT_TRICHY_ID);
        String jwtA = login(studentA.getEmail());
        String jwtB = login(studentB.getEmail());
        LocalDate date = LocalDate.now(INDIA_ZONE).plusDays(11);

        MvcResult ctxRes = mockMvc.perform(get("/api/v1/campus-ordering/context").header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk()).andReturn();
        JsonNode ctx = objectMapper.readTree(ctxRes.getResponse().getContentAsString());
        String pickupId = ctx.get("pickupPoints").get(0).get("id").asText();
        String lunchSlotId = findSlotByCode(ctx.get("deliverySlots"), "LUNCH_DEFAULT").get("id").asText();

        // Scheduled orders: a small order and a large order (25 x item) both succeed; no minimum exists.
        for (int qty : new int[] {1, 25}) {
            mockMvc.perform(post("/api/v1/campus-ordering/orders")
                            .header("Authorization", "Bearer " + jwtA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "slotId", lunchSlotId,
                                    "pickupPointId", pickupId,
                                    "vendorId", "mock-dakshin-tiffins",
                                    "targetDeliveryDate", date.plusDays(qty == 1 ? 0 : 1).toString(),
                                    "items", List.of(Map.of("itemId", "mdt-1", "quantity", qty)),
                                    "userConfirmed", true))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.orderMode").value("SCHEDULED_SLOT"));
        }

        // Student A cancels a large scheduled order; Student B's off-slot quote must reflect only B's own items.
        MvcResult big = mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + jwtA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", lunchSlotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-dakshin-tiffins",
                                "targetDeliveryDate", date.plusDays(2).toString(),
                                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 25)),
                                "userConfirmed", true))))
                .andExpect(status().isOk()).andReturn();
        String orderId = objectMapper.readTree(big.getResponse().getContentAsString()).get("id").asText();
        mockMvc.perform(post("/api/v1/campus-ordering/orders/" + orderId + "/cancel")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk());

        String payload = flexQuotePayload(null, pickupId, date, "15:00:00", "16:30:00", "msc-2", 1);
        MvcResult quoteB = mockMvc.perform(post("/api/v1/campus-ordering/flexible-off-slot/quote")
                        .header("Authorization", "Bearer " + jwtB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk()).andReturn();
        JsonNode q = objectMapper.readTree(quoteB.getResponse().getContentAsString());
        assertThat(q.get("projectedOffSlotDemandInr").decimalValue())
                .isEqualByComparingTo(q.get("itemSubtotalInr").decimalValue());
        assertThat(q.get("itemSubtotalInr").decimalValue()).isLessThanOrEqualTo(new java.math.BigDecimal("2000"));
    }

    private String flexQuotePayload(
            String slotId, String pickupId, LocalDate date, String start, String end, String itemId, int qty)
            throws Exception {
        if (slotId == null) {
            return objectMapper.writeValueAsString(Map.of(
                    "pickupPointId", pickupId,
                    "vendorId", "mock-spice-courtyard",
                    "requestedDeliveryDate", date.toString(),
                    "requestedStartTime", start,
                    "requestedEndTime", end,
                    "items", List.of(Map.of("itemId", itemId, "quantity", qty))));
        }
        return objectMapper.writeValueAsString(Map.of(
                "slotId", slotId,
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", date.toString(),
                "requestedStartTime", start,
                "requestedEndTime", end,
                "items", List.of(Map.of("itemId", itemId, "quantity", qty))));
    }

    private String flexSubmitPayload(
            String pickupId, LocalDate date, String start, String end, String itemId, int qty) throws Exception {
        return objectMapper.writeValueAsString(Map.of(
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", date.toString(),
                "requestedStartTime", start,
                "requestedEndTime", end,
                "studentNote", "Off-slot lab dinner coordination",
                "userConfirmed", true,
                "items", List.of(Map.of("itemId", itemId, "quantity", qty))));
    }

    private JsonNode findSlotByCode(JsonNode arr, String code) {
        for (JsonNode n : arr) {
            if (code.equals(n.get("slotCode").asText())) return n;
        }
        throw new AssertionError("Slot not found: " + code);
    }

    private User createActiveUser(String email, String name, UserRole role, UUID collegeId) {
        College college = collegeId == null ? null : collegeRepository.findById(collegeId).orElseThrow();
        if (college != null && college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {
            college.setOnboardingStatus(CollegeOnboardingStatus.VERIFIED);
            college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
            college = collegeRepository.save(college);
        }
        User user = new User();
        user.setEmail(email);
        user.setDisplayName(name);
        user.setRole(role);
        user.setCollege(college);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        user.setCollegeVerified(true);
        if (role == UserRole.STUDENT) {
            user.setStudentIdCode("FX-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Flexible Ops Admin");
        }
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", email,
                                "password", "WolfySecure123!"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }
}

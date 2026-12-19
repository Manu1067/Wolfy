
package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import com.wolfy.backend.repository.AuthAuditEventRepository;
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
 * Integration tests verifying Wolfy's campus-first scheduled ordering domain:
 * - Zero requirement for personal Swiggy OAuth.
 * - Recurring scheduled slots work with zero planning interests and orders under ₹2,000.
 * - Flexible Off-Slot eligibility is based on each student's own food subtotal strictly above ₹2,000.
 * - Combined Flexible Off-Slot demand is for operational visibility and never unlocks individual eligibility.
 * - Server-enforced verified vs unverified student benefits.
 * - College isolation, role permissions, scheduled-slot threshold rejection, and audit logging.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CampusOrderingTests {

    private static final UUID IIIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111101");

    private static final UUID NIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111102");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CollegeRepository collegeRepository;

    @Autowired
    private AuthAuditEventRepository auditEventRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void scheduledOrderingWorksWithoutSwiggyZeroInterestAndBelow2000() throws Exception {

        User verifiedStudent = createActiveUser(
                "campus.ver." + UUID.randomUUID() + "@iiitt.ac.in",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                true);

        String studentJwt = login(verifiedStudent.getEmail());

        // 1. Load context without any Swiggy OAuth connection.

        MvcResult ctxResult = mockMvc.perform(
                        get("/api/v1/campus-ordering/context")
                                .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeProvider").value("MOCK_DEV"))
                .andExpect(jsonPath("$.mockCatalogActive").value(true))
                .andExpect(jsonPath("$.personalSwiggyConnected").value(false))
                .andExpect(jsonPath("$.eligibleForVerifiedBenefits").value(true))
                .andExpect(jsonPath("$.collegeServiceabilityStatus").value("UNSERVICED"))
                .andReturn();

        JsonNode ctx = objectMapper.readTree(
                ctxResult.getResponse().getContentAsString());

        String pickupId = ctx.get("pickupPoints")
                .get(0)
                .get("id")
                .asText();

        JsonNode lunchSlot = findSlotByCode(
                ctx.get("deliverySlots"),
                "LUNCH_DEFAULT");

        assertThat(lunchSlot.get("startTime").asText()).startsWith("12:30");
        assertThat(lunchSlot.get("endTime").asText()).startsWith("14:00");
        assertThat(lunchSlot.get("todayInterestCount").asLong()).isEqualTo(0L);
        assertThat(lunchSlot.get("offSlotThresholdInr").isNull()).isTrue();

        String lunchSlotId = lunchSlot.get("id").asText();

        // 2. Browse MOCK_DEV vendors and menu.

        mockMvc.perform(
                        get("/api/v1/campus-ordering/vendors")
                                .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].mockData").value(true))
                .andExpect(jsonPath("$[0].providerSource").value("MOCK_DEV"));

        mockMvc.perform(
                        get("/api/v1/campus-ordering/vendors/mock-dakshin-tiffins/menu")
                                .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vendor.mockData").value(true))
                .andExpect(jsonPath("$.items[0].priceInr").value(95.00));

        // 3. Place an order under ₹2,000 (₹95 item) with zero planning interest.
        // Verified student gets 10% off ₹95 (₹9.50) + reduced scheduled fee ₹5.00.
        // Total payable = ₹90.50.

        LocalDate tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1);

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + studentJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "targetDeliveryDate", tomorrow.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)),
                                        "userConfirmed", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderMode").value("SCHEDULED_SLOT"))
                .andExpect(jsonPath("$.mockOrder").value(true))
                .andExpect(jsonPath("$.verifiedBenefitApplied").value(true))
                .andExpect(jsonPath("$.itemSubtotalInr").value(95.00))
                .andExpect(jsonPath("$.benefitDiscountInr").value(9.50))
                .andExpect(jsonPath("$.deliveryFeeInr").value(5.00))
                .andExpect(jsonPath("$.totalPayableInr").value(90.50))
                .andExpect(jsonPath("$.offSlotThresholdInr").doesNotExist());

        // 4. Out-of-stock item rejected and unconfirmed order rejected.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + studentJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-spice-courtyard",
                                        "targetDeliveryDate", tomorrow.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "msc-4", "quantity", 1)),
                                        "userConfirmed", true))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("UNAVAILABLE_MENU_ITEMS"));

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + studentJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)),
                                        "userConfirmed", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("ORDER_CONFIRMATION_REQUIRED"));
    }

    @Test
    void unverifiedStudentDoesNotReceiveVerifiedBenefitsAndOffSlotDemandTracksSeparately()
            throws Exception {

        User unverifiedStudent = createActiveUser(
                "campus.unver." + UUID.randomUUID() + "@nitt.edu",
                UserRole.STUDENT,
                NIT_TRICHY_ID,
                false);

        String jwt = login(unverifiedStudent.getEmail());

        MvcResult ctxRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/context")
                                .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eligibleForVerifiedBenefits").value(false))
                .andReturn();

        JsonNode ctx = objectMapper.readTree(
                ctxRes.getResponse().getContentAsString());

        String pickupId = ctx.get("pickupPoints")
                .get(0)
                .get("id")
                .asText();

        String lunchSlotId = findSlotByCode(
                ctx.get("deliverySlots"),
                "LUNCH_DEFAULT")
                .get("id")
                .asText();

        // 1. Unverified student pays full scheduled base fee ₹15
        // and receives no student discount.

        LocalDate tomorrow = LocalDate.now(ZoneId.of("Asia/Kolkata")).plusDays(1);

        mockMvc.perform(
                        post("/api/v1/campus-ordering/cart/quote")
                                .header("Authorization", "Bearer " + jwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "targetDeliveryDate", tomorrow.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)))))
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verifiedBenefitApplied").value(false))
                .andExpect(jsonPath("$.benefitDiscountInr").value(0))
                .andExpect(jsonPath("$.deliveryFeeInr").value(15.00))
                .andExpect(jsonPath("$.totalPayableInr").value(110.00))
                .andExpect(jsonPath("$.thresholdApplicable").value(false));

        // 2. Quote a ₹1,100 Flexible Off-Slot food order.
        //
        // Quote calculation is successful (HTTP 200), but the individual
        // order is NOT eligible because the food subtotal is not strictly
        // greater than ₹2,000.
        //
        // Flexible Off-Slot uses its dedicated endpoint and does not use
        // the regular scheduled-order endpoint.

        String flexQuotePayload = objectMapper.writeValueAsString(Map.of(
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", tomorrow.toString(),
                "requestedStartTime", "15:00:00",
                "requestedEndTime", "16:30:00",
                "items", List.of(
                        Map.of("itemId", "msc-2", "quantity", 5))));

        MvcResult quoteRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/quote")
                                .header("Authorization", "Bearer " + jwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexQuotePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.validForRequest").value(false))
                .andExpect(jsonPath("$.itemSubtotalInr").value(1100.00))
                .andExpect(jsonPath("$.eligibleOrderValueInr").value(1100.00))
                .andExpect(jsonPath("$.currentCombinedDemandInr").value(0.00))
                .andExpect(jsonPath("$.projectedCombinedDemandInr").value(1100.00))
                .andExpect(jsonPath("$.thresholdSignalReached").value(false))
                .andReturn();

        JsonNode quote = objectMapper.readTree(
                quoteRes.getResponse().getContentAsString());

        assertThat(quote.get("itemSubtotalInr").decimalValue())
                .isEqualByComparingTo("1100.00");

        // 3. Attempting to submit the same ₹1,100 order must be rejected.
        // Delivery fees cannot be added to the food subtotal to qualify.

        String flexSubmitPayload = objectMapper.writeValueAsString(Map.of(
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", tomorrow.toString(),
                "requestedStartTime", "15:00:00",
                "requestedEndTime", "16:30:00",
                "studentNote", "Flexible Off-Slot eligibility test",
                "userConfirmed", true,
                "items", List.of(
                        Map.of("itemId", "msc-2", "quantity", 5))));

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFF_SLOT_MINIMUM_NOT_MET"));

        // 4. Planning interest submits cleanly for analytics
        // without gating regular scheduled delivery slots.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/interests")
                                .header("Authorization", "Bearer " + jwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "targetDate", tomorrow.toString(),
                                        "preferredCategory", "Biryani"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slotName").value("Lunch Delivery Slot"));
    }

    @Test
    void enforcesCollegeIsolationAdminPermissionsScheduledThresholdBlockAndPlatformConfig()
            throws Exception {

        User trichyStudent = createActiveUser(
                "iso.student." + UUID.randomUUID() + "@iiitt.ac.in",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                true);

        User nitAdmin = createActiveUser(
                "iso.admin." + UUID.randomUUID() + "@nitt.edu",
                UserRole.COLLEGE_ADMIN,
                NIT_TRICHY_ID,
                true);

        User platformAdmin = createActiveUser(
                "iso.platform." + UUID.randomUUID() + "@wolfy.app",
                UserRole.PLATFORM_ADMIN,
                null,
                true);

        String trichyStudentJwt = login(trichyStudent.getEmail());
        String nitAdminJwt = login(nitAdmin.getEmail());
        String platformAdminJwt = login(platformAdmin.getEmail());

        // Trigger defaults for both colleges.

        mockMvc.perform(
                        get("/api/v1/campus-ordering/context")
                                .header("Authorization", "Bearer " + trichyStudentJwt))
                .andExpect(status().isOk());

        MvcResult nitOverviewRes = mockMvc.perform(
                        get("/api/v1/college-admin/campus-ordering/overview")
                                .header("Authorization", "Bearer " + nitAdminJwt))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode nitOverview = objectMapper.readTree(
                nitOverviewRes.getResponse().getContentAsString());

        String nitSlotId = findSlotByCode(
                nitOverview.get("slots"),
                "LUNCH_DEFAULT")
                .get("id")
                .asText();

        String nitPickupId = nitOverview.get("pickupPoints")
                .get(0)
                .get("id")
                .asText();

        // 1. Cross-college student access denied:
        // IIIT Trichy student attempts to use NIT Trichy slot and pickup.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/cart/quote")
                                .header("Authorization", "Bearer " + trichyStudentJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", nitSlotId,
                                        "pickupPointId", nitPickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)))))
                )
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("CROSS_COLLEGE_ACCESS_DENIED"));

        // 2. Cross-college admin access denied:
        // NIT Admin cannot access IIIT Trichy administration.

        mockMvc.perform(
                        get("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/campus-ordering/overview")
                                .header("Authorization", "Bearer " + nitAdminJwt))
                .andExpect(status().isForbidden());

        // A student cannot access the platform admin route.

        mockMvc.perform(
                        get("/api/v1/platform-admin/ordering-config")
                                .header("Authorization", "Bearer " + trichyStudentJwt))
                .andExpect(status().isForbidden());

        // 3. Scheduled slot threshold restriction enforced in backend validation.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + NIT_TRICHY_ID
                                + "/slots")
                                .header("Authorization", "Bearer " + nitAdminJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotCode", "BAD_SCHEDULED",
                                        "slotName", "Disallowed Threshold Slot",
                                        "slotType", "SCHEDULED_SLOT",
                                        "startTime", "15:00:00",
                                        "endTime", "16:30:00",
                                        "baseDeliveryFeeInr", 15,
                                        "verifiedStudentDeliveryFeeInr", 5,
                                        "verifiedStudentDiscountPct", 10,
                                        "minStudentCount", 20))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("SCHEDULED_SLOT_THRESHOLD_FORBIDDEN"));

        // 4. NIT Admin creates a valid pickup point and updates schedule.
        // Both operations must be audited.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + NIT_TRICHY_ID
                                + "/pickup-points")
                                .header("Authorization", "Bearer " + nitAdminJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "name", "Orion Academic Atrium",
                                        "landmarkDetails", "North entrance gate",
                                        "defaultPoint", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Orion Academic Atrium"));

        mockMvc.perform(
                        put("/api/v1/college-admin/colleges/"
                                + NIT_TRICHY_ID
                                + "/slots/"
                                + nitSlotId)
                                .header("Authorization", "Bearer " + nitAdminJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotCode", "LUNCH_DEFAULT",
                                        "slotName", "Lunch Delivery Slot",
                                        "slotType", "SCHEDULED_SLOT",
                                        "startTime", "12:15:00",
                                        "endTime", "13:45:00",
                                        "baseDeliveryFeeInr", 15,
                                        "verifiedStudentDeliveryFeeInr", 5,
                                        "verifiedStudentDiscountPct", 10))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.startTime").value("12:15:00"));

        // 5. Platform Admin config update.
        // SWIGGY_MCP is an optional adapter and must not fabricate listings.

        mockMvc.perform(
                        put("/api/v1/platform-admin/ordering-config")
                                .header("Authorization", "Bearer " + platformAdminJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "activeProvider", "SWIGGY_MCP",
                                        "defaultLunchStart", "12:30:00",
                                        "defaultLunchEnd", "14:00:00",
                                        "defaultEveningStart", "18:00:00",
                                        "defaultEveningEnd", "20:00:00",
                                        "defaultScheduledDeliveryFeeInr", 15,
                                        "defaultVerifiedStudentDeliveryFeeInr", 5,
                                        "defaultVerifiedStudentDiscountPct", 10,
                                        "defaultOffSlotDeliveryFeeInr", 39,
                                        "defaultOffSlotDemandThresholdInr", 2000))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeProvider").value("SWIGGY_MCP"));

        // Without live serviceability, no fake vendors are fabricated.

        mockMvc.perform(
                        get("/api/v1/campus-ordering/vendors")
                                .header("Authorization", "Bearer " + trichyStudentJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        // Restore MOCK_DEV so subsequent tests keep the default provider.

        mockMvc.perform(
                        put("/api/v1/platform-admin/ordering-config")
                                .header("Authorization", "Bearer " + platformAdminJwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "activeProvider", "MOCK_DEV",
                                        "defaultLunchStart", "12:30:00",
                                        "defaultLunchEnd", "14:00:00",
                                        "defaultEveningStart", "18:00:00",
                                        "defaultEveningEnd", "20:00:00",
                                        "defaultScheduledDeliveryFeeInr", 15,
                                        "defaultVerifiedStudentDeliveryFeeInr", 5,
                                        "defaultVerifiedStudentDiscountPct", 10,
                                        "defaultOffSlotDeliveryFeeInr", 39,
                                        "defaultOffSlotDemandThresholdInr", 2000))))
                .andExpect(status().isOk());

        assertThat(auditEventRepository.findTop25ByOrderByCreatedAtDesc())
                .extracting("eventType")
                .contains(
                        "CAMPUS_PICKUP_POINT_CREATED",
                        "CAMPUS_SLOT_UPDATED",
                        "PLATFORM_ORDERING_CONFIG_UPDATED");
    }

    private JsonNode findSlotByCode(JsonNode slots, String code) {

        for (JsonNode s : slots) {
            if (code.equals(s.get("slotCode").asText())) {
                return s;
            }
        }

        throw new AssertionError("Slot code not found: " + code);
    }

    private User createActiveUser(
            String email,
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
        user.setDisplayName("Wolfy Campus User");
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
                    "CMP-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Campus Mess & Dining Coordinator");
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

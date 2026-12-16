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
import com.wolfy.backend.domain.CampusBenefitOffer;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.AuthAuditEventRepository;
import com.wolfy.backend.repository.CampusBenefitOfferRepository;
import com.wolfy.backend.repository.CollegeRepository;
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
 * Integration tests for Phase 7: Student Benefits, Campus Discounts & Rewards.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CampusBenefitsTests {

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
    private CampusBenefitOfferRepository offerRepository;

    @Autowired
    private AuthAuditEventRepository auditEventRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void enforcesEligibilityIsolationClampingReversalAndBusinessRules() throws Exception {
        User verifiedIiitStudent = createActiveUser(
                "ben.ver." + UUID.randomUUID() + "@iiitt.ac.in",
                "Verified IIIT Student",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                true);
        User unverifiedIiitStudent = createActiveUser(
                "ben.unv." + UUID.randomUUID() + "@iiitt.ac.in",
                "Unverified IIIT Student",
                UserRole.STUDENT,
                IIIT_TRICHY_ID,
                false);
        User nitStudent = createActiveUser(
                "ben.nit." + UUID.randomUUID() + "@nitt.edu",
                "Verified NIT Student",
                UserRole.STUDENT,
                NIT_TRICHY_ID,
                true);
        User iiitAdmin = createActiveUser(
                "ben.cadm." + UUID.randomUUID() + "@iiitt.ac.in",
                "IIIT Benefits Admin",
                UserRole.COLLEGE_ADMIN,
                IIIT_TRICHY_ID,
                true);
        User nitAdmin = createActiveUser(
                "ben.nadm." + UUID.randomUUID() + "@nitt.edu",
                "NIT Benefits Admin",
                UserRole.COLLEGE_ADMIN,
                NIT_TRICHY_ID,
                true);
        User platformAdmin = createActiveUser(
                "ben.plat." + UUID.randomUUID() + "@wolfy.app",
                "Platform Benefits Admin",
                UserRole.PLATFORM_ADMIN,
                null,
                true);

        String jwtVerified = login(verifiedIiitStudent.getEmail());
        String jwtUnverified = login(unverifiedIiitStudent.getEmail());
        String jwtNit = login(nitStudent.getEmail());
        String jwtIiitAdmin = login(iiitAdmin.getEmail());
        String jwtNitAdmin = login(nitAdmin.getEmail());
        String jwtPlatform = login(platformAdmin.getEmail());

        LocalDate today = LocalDate.now(INDIA_ZONE);
        LocalDate targetDate = today.plusDays(3);

        // Discover IIIT Lunch slot, Off-Slot, and pickup point
        MvcResult poolRes = mockMvc.perform(get("/api/v1/campus-ordering/pool")
                        .param("date", targetDate.toString())
                        .header("Authorization", "Bearer " + jwtVerified))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode pool = objectMapper.readTree(poolRes.getResponse().getContentAsString());
        JsonNode lunchSlot = findPoolSlot(pool.get("scheduledSlots"), "LUNCH_DEFAULT");
        String lunchSlotId = lunchSlot.get("slotId").asText();
        String pickupId = lunchSlot.get("pickupPointId").asText();
        String offSlotId = pool.get("flexibleOffSlotPool").get("slotId").asText();

        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String iiitCouponCode = "IIIT500_" + suffix;
        String suspendedCode = "SUSP_" + suffix;
        String expiredCode = "EXPD_" + suffix;

        // 1. College Admin creates a large ₹500 fixed-discount coupon restricted to IIIT Trichy verified students
        MvcResult createCollegeOfferRes = mockMvc.perform(post("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/benefits")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("offerCode", iiitCouponCode),
                                Map.entry("title", "IIIT Trichy Welcome ₹500 Off"),
                                Map.entry("description", "College-specific scheduled lunch credit"),
                                Map.entry("benefitType", "FIXED_VALUE_DISCOUNT"),
                                Map.entry("applicableSlotType", "SCHEDULED_SLOT"),
                                Map.entry("requiresCollegeVerified", true),
                                Map.entry("requiresCouponCode", true),
                                Map.entry("fixedDiscountInr", 500.00),
                                Map.entry("validFrom", today.minusDays(1).toString()),
                                Map.entry("validUntil", today.plusDays(14).toString()),
                                Map.entry("perStudentUsageLimit", 2)
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.scope").value("COLLEGE_SPECIFIC"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn();
        String iiitOfferId = objectMapper.readTree(createCollegeOfferRes.getResponse().getContentAsString())
                .get("id").asText();

        // Audit event recorded for college benefit creation
        assertThat(auditEventRepository.findTop25ByOrderByCreatedAtDesc())
                .anyMatch(ev -> "COLLEGE_BENEFIT_CREATED".equals(ev.getEventType())
                        && ev.getDetails() != null && ev.getDetails().contains(iiitCouponCode));

        // Cross-college admin isolation: NIT Admin cannot view, create, or mutate IIIT offers (403)
        mockMvc.perform(get("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/benefits")
                        .header("Authorization", "Bearer " + jwtNitAdmin))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/benefits/" + iiitOfferId + "/status")
                        .header("Authorization", "Bearer " + jwtNitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + NIT_TRICHY_ID + "/benefits/" + iiitOfferId + "/status")
                        .header("Authorization", "Bearer " + jwtNitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isForbidden());

        // Student cannot access admin benefit endpoints (403)
        mockMvc.perform(get("/api/v1/platform-admin/benefits")
                        .header("Authorization", "Bearer " + jwtVerified))
                .andExpect(status().isForbidden());

        // 2. Platform Admin creates a suspended offer and an already-expired offer
        MvcResult suspRes = mockMvc.perform(post("/api/v1/platform-admin/benefits")
                        .header("Authorization", "Bearer " + jwtPlatform)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "offerCode", suspendedCode,
                                "title", "Paused Campaign",
                                "benefitType", "PERCENTAGE_FOOD_DISCOUNT",
                                "scope", "PLATFORM_WIDE",
                                "requiresCollegeVerified", true,
                                "requiresCouponCode", true,
                                "discountPercentage", 20.0,
                                "validFrom", today.minusDays(1).toString(),
                                "validUntil", today.plusDays(10).toString()
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String suspendedId = objectMapper.readTree(suspRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/v1/platform-admin/benefits/" + suspendedId + "/status")
                        .header("Authorization", "Bearer " + jwtPlatform)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        mockMvc.perform(post("/api/v1/platform-admin/benefits")
                        .header("Authorization", "Bearer " + jwtPlatform)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "offerCode", expiredCode,
                                "title", "Expired Campaign",
                                "benefitType", "FIXED_VALUE_DISCOUNT",
                                "scope", "PLATFORM_WIDE",
                                "requiresCollegeVerified", true,
                                "requiresCouponCode", true,
                                "fixedDiscountInr", 30.0,
                                "validFrom", today.minusDays(10).toString(),
                                "validUntil", today.minusDays(2).toString()
                        ))))
                .andExpect(status().isOk());

        // 3. Verified student sees IIIT500 in availableOffers; unverified sees it locked in ineligibleOffers; NIT student does NOT see IIIT500 at all
        MvcResult verWalletRes = mockMvc.perform(get("/api/v1/campus-ordering/benefits/wallet")
                        .header("Authorization", "Bearer " + jwtVerified))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentCollegeVerified").value(true))
                .andExpect(jsonPath("$.eligibleForVerifiedBenefits").value(true))
                .andReturn();
        JsonNode verWallet = objectMapper.readTree(verWalletRes.getResponse().getContentAsString());
        assertThat(containsOfferCode(verWallet.get("availableOffers"), iiitCouponCode)).isTrue();
        assertThat(containsOfferCode(verWallet.get("expiredOffers"), expiredCode)).isTrue();

        MvcResult unvWalletRes = mockMvc.perform(get("/api/v1/campus-ordering/benefits/wallet")
                        .header("Authorization", "Bearer " + jwtUnverified))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studentCollegeVerified").value(false))
                .andExpect(jsonPath("$.eligibleForVerifiedBenefits").value(false))
                .andReturn();
        JsonNode unvWallet = objectMapper.readTree(unvWalletRes.getResponse().getContentAsString());
        assertThat(containsOfferCode(unvWallet.get("availableOffers"), iiitCouponCode)).isFalse();
        assertThat(containsOfferCode(unvWallet.get("ineligibleOffers"), iiitCouponCode)).isTrue();

        MvcResult nitWalletRes = mockMvc.perform(get("/api/v1/campus-ordering/benefits/wallet")
                        .header("Authorization", "Bearer " + jwtNit))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode nitWallet = objectMapper.readTree(nitWalletRes.getResponse().getContentAsString());
        assertThat(containsOfferCode(nitWallet.get("availableOffers"), iiitCouponCode)).isFalse();
        assertThat(containsOfferCode(nitWallet.get("ineligibleOffers"), iiitCouponCode)).isFalse();

        // 4. Reject unverified student, cross-college student, suspended offer, expired offer, and slot-type mismatch
        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtUnverified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, iiitCouponCode)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("COLLEGE_VERIFICATION_REQUIRED"));

        // Discover NIT slot so NIT student tries IIIT coupon against NIT slot
        MvcResult nitPoolRes = mockMvc.perform(get("/api/v1/campus-ordering/pool")
                        .param("date", targetDate.toString())
                        .header("Authorization", "Bearer " + jwtNit))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode nitLunch = findPoolSlot(objectMapper.readTree(nitPoolRes.getResponse().getContentAsString()).get("scheduledSlots"), "LUNCH_DEFAULT");
        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtNit)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(nitLunch.get("slotId").asText(), nitLunch.get("pickupPointId").asText(), targetDate, iiitCouponCode)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("OFFER_COLLEGE_MISMATCH"));

        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, suspendedCode)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFFER_SUSPENDED"));

        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, expiredCode)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFFER_EXPIRED"));

        // Flexible off-slot rejected for scheduled-only coupon (slot-type isolation), while regular off-slot ordering works normally without coupon
        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(offSlotId, pickupId, targetDate, iiitCouponCode)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFFER_SLOT_TYPE_MISMATCH"));

        // Verified student receives automatic non-coupon promo; unverified does not
        String autoCode = "AUTO10_" + suffix;
        MvcResult autoCreateRes = mockMvc.perform(post("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/benefits")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("offerCode", autoCode),
                                Map.entry("title", "Automatic Verified 10% Food Discount"),
                                Map.entry("benefitType", "PERCENTAGE_FOOD_DISCOUNT"),
                                Map.entry("applicableSlotType", "SCHEDULED_SLOT"),
                                Map.entry("requiresCollegeVerified", true),
                                Map.entry("requiresCouponCode", false),
                                Map.entry("discountPercentage", 10.0),
                                Map.entry("maxDiscountInr", 50.0),
                                Map.entry("validFrom", today.minusDays(1).toString()),
                                Map.entry("validUntil", today.plusDays(14).toString())
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String autoOfferId = objectMapper.readTree(autoCreateRes.getResponse().getContentAsString())
                .get("id").asText();

        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedOfferCode").value(autoCode));

        mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtUnverified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verifiedBenefitApplied").value(false))
                .andExpect(jsonPath("$.promoDiscountInr").value(0));

        // Cleanly suspend the automatic test offer so sibling test classes retain clean baseline quotes
        mockMvc.perform(patch("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/benefits/" + autoOfferId + "/status")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "SUSPENDED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));

        // 5. Server-authoritative clamping: ₹500 coupon on ₹95 order must NOT produce negative payable total
        MvcResult clampedQuoteRes = mockMvc.perform(post("/api/v1/campus-ordering/cart/quote")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(quotePayload(lunchSlotId, pickupId, targetDate, iiitCouponCode)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedOfferCode").value(iiitCouponCode))
                .andReturn();
        JsonNode clampedQuote = objectMapper.readTree(clampedQuoteRes.getResponse().getContentAsString());
        assertThat(clampedQuote.get("totalPayableInr").asDouble()).isGreaterThanOrEqualTo(0.0);
        assertThat(clampedQuote.get("promoDiscountInr").asDouble()).isLessThanOrEqualTo(95.0);

        // Place order with ₹500 coupon -> verify persisted appliedOfferCode & non-negative total, then cancel -> reverses redemption
        MvcResult placedRes = mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + jwtVerified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload(lunchSlotId, pickupId, targetDate, iiitCouponCode)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appliedOfferCode").value(iiitCouponCode))
                .andReturn();
        JsonNode placedOrder = objectMapper.readTree(placedRes.getResponse().getContentAsString());
        assertThat(placedOrder.get("totalPayableInr").asDouble()).isGreaterThanOrEqualTo(0.0);
        String orderId = placedOrder.get("id").asText();

        // Regular scheduled order BELOW ₹2,000 works for unverified student with ZERO promo/minimum hurdles
        mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + jwtUnverified)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload(lunchSlotId, pickupId, targetDate, null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verifiedBenefitApplied").value(false));

        // Cancel order -> reverses redemption & decrements usage counter back to 0
        mockMvc.perform(post("/api/v1/campus-ordering/orders/" + orderId + "/cancel")
                        .header("Authorization", "Bearer " + jwtVerified))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        CampusBenefitOffer reloaded = offerRepository.findByOfferCodeIgnoreCase(iiitCouponCode).orElseThrow();
        assertThat(reloaded.getCurrentUsageCount()).isEqualTo(0);

        mockMvc.perform(get("/api/v1/campus-ordering/benefits/wallet")
                        .header("Authorization", "Bearer " + jwtVerified))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.redemptionHistory[0].redemptionStatus").value("REVERSED"));
    }

    @Test
    void enforcesUsageLimitSafelyUnderConcurrency() throws Exception {
        User platformAdmin = createActiveUser(
                "ben.conc.plat." + UUID.randomUUID() + "@wolfy.app",
                "Conc Platform Admin",
                UserRole.PLATFORM_ADMIN,
                null,
                true);
        String jwtPlatform = login(platformAdmin.getEmail());

        LocalDate today = LocalDate.now(INDIA_ZONE);
        LocalDate targetDate = today.plusDays(7);
        String scarceCode = "SCARCE1_" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        mockMvc.perform(post("/api/v1/platform-admin/benefits")
                        .header("Authorization", "Bearer " + jwtPlatform)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.ofEntries(
                                Map.entry("offerCode", scarceCode),
                                Map.entry("title", "Flash Single-Use Credit"),
                                Map.entry("benefitType", "FIXED_VALUE_DISCOUNT"),
                                Map.entry("scope", "PLATFORM_WIDE"),
                                Map.entry("requiresCollegeVerified", true),
                                Map.entry("requiresCouponCode", true),
                                Map.entry("fixedDiscountInr", 25.00),
                                Map.entry("validFrom", today.minusDays(1).toString()),
                                Map.entry("validUntil", today.plusDays(5).toString()),
                                Map.entry("totalUsageLimit", 1)
                        ))))
                .andExpect(status().isOk());

        // Create 4 verified students competing concurrently for the 1-use offer
        List<String> studentJwts = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            User st = createActiveUser(
                    "ben.conc.st" + i + "." + UUID.randomUUID() + "@iiitt.ac.in",
                    "Conc Student " + i,
                    UserRole.STUDENT,
                    IIIT_TRICHY_ID,
                    true);
            studentJwts.add(login(st.getEmail()));
        }

        MvcResult poolRes = mockMvc.perform(get("/api/v1/campus-ordering/pool")
                        .param("date", targetDate.toString())
                        .header("Authorization", "Bearer " + studentJwts.get(0)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode lunchSlot = findPoolSlot(
                objectMapper.readTree(poolRes.getResponse().getContentAsString()).get("scheduledSlots"),
                "LUNCH_DEFAULT");
        String lunchSlotId = lunchSlot.get("slotId").asText();
        String pickupId = lunchSlot.get("pickupPointId").asText();
        String body = orderPayload(lunchSlotId, pickupId, targetDate, scarceCode);

        ExecutorService poolExec = Executors.newFixedThreadPool(4);
        CountDownLatch startGate = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);

        List<Callable<Integer>> tasks = new ArrayList<>();
        for (String jwt : studentJwts) {
            tasks.add(() -> {
                startGate.await(5, TimeUnit.SECONDS);
                MvcResult res = mockMvc.perform(post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + jwt)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body))
                        .andReturn();
                int sc = res.getResponse().getStatus();
                if (sc == 200) {
                    successCount.incrementAndGet();
                } else if (sc == 409) {
                    conflictCount.incrementAndGet();
                }
                return sc;
            });
        }

        List<Future<Integer>> futures = new ArrayList<>();
        for (Callable<Integer> t : tasks) {
            futures.add(poolExec.submit(t));
        }
        startGate.countDown();
        for (Future<Integer> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        poolExec.shutdown();

        assertThat(successCount.get()).isEqualTo(1);
        assertThat(conflictCount.get()).isEqualTo(3);

        CampusBenefitOffer persisted = offerRepository.findByOfferCodeIgnoreCase(scarceCode).orElseThrow();
        assertThat(persisted.getCurrentUsageCount()).isEqualTo(1);
    }

    private String quotePayload(String slotId, String pickupId, LocalDate targetDate, String couponCode) throws Exception {
        if (couponCode == null) {
            return objectMapper.writeValueAsString(Map.of(
                    "slotId", slotId,
                    "pickupPointId", pickupId,
                    "vendorId", "mock-dakshin-tiffins",
                    "targetDeliveryDate", targetDate.toString(),
                    "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1))));
        }
        return objectMapper.writeValueAsString(Map.of(
                "slotId", slotId,
                "pickupPointId", pickupId,
                "vendorId", "mock-dakshin-tiffins",
                "targetDeliveryDate", targetDate.toString(),
                "couponCode", couponCode,
                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1))));
    }

    private String orderPayload(String slotId, String pickupId, LocalDate targetDate, String couponCode) throws Exception {
        if (couponCode == null) {
            return objectMapper.writeValueAsString(Map.of(
                    "slotId", slotId,
                    "pickupPointId", pickupId,
                    "vendorId", "mock-dakshin-tiffins",
                    "targetDeliveryDate", targetDate.toString(),
                    "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                    "userConfirmed", true));
        }
        return objectMapper.writeValueAsString(Map.of(
                "slotId", slotId,
                "pickupPointId", pickupId,
                "vendorId", "mock-dakshin-tiffins",
                "targetDeliveryDate", targetDate.toString(),
                "couponCode", couponCode,
                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                "userConfirmed", true));
    }

    private boolean containsOfferCode(JsonNode arr, String code) {
        if (arr == null || !arr.isArray()) {
            return false;
        }
        for (JsonNode n : arr) {
            if (code.equals(n.get("offerCode").asText())) {
                return true;
            }
        }
        return false;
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
            String email, String displayName, UserRole role, UUID collegeId, boolean collegeVerified) {
        College college = collegeId == null ? null : collegeRepository.findById(collegeId).orElseThrow();
        if (college != null && college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {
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
            user.setStudentIdCode("BN-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Benefits Admin");
        }
        return userRepository.save(user);
    }

    private String login(String email) throws Exception {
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

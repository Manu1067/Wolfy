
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
class FlexibleOffSlotDeliveryTests {

    private static final UUID IIIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111101");

    private static final UUID NIT_TRICHY_ID =
            UUID.fromString("11111111-1111-4111-8111-111111111102");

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
    void separatesFlexibleWorkflowFromScheduledSlotsAggregatesDemandAndEnforcesConfirmationAndIsolation()
            throws Exception {

        User studentA = createActiveUser(
                "flex.stA." + UUID.randomUUID() + "@iiitt.ac.in",
                "Flex Student A",
                UserRole.STUDENT,
                IIIT_TRICHY_ID);

        User studentB = createActiveUser(
                "flex.stB." + UUID.randomUUID() + "@iiitt.ac.in",
                "Flex Student B",
                UserRole.STUDENT,
                IIIT_TRICHY_ID);

        User studentC = createActiveUser(
                "flex.stC." + UUID.randomUUID() + "@iiitt.ac.in",
                "Flex Student C",
                UserRole.STUDENT,
                IIIT_TRICHY_ID);

        User iiitAdmin = createActiveUser(
                "flex.iiit." + UUID.randomUUID() + "@iiitt.ac.in",
                "IIIT Ops Admin",
                UserRole.COLLEGE_ADMIN,
                IIIT_TRICHY_ID);

        User nitAdmin = createActiveUser(
                "flex.nit." + UUID.randomUUID() + "@nitt.edu",
                "NIT Ops Admin",
                UserRole.COLLEGE_ADMIN,
                NIT_TRICHY_ID);

        String jwtA = login(studentA.getEmail());
        String jwtB = login(studentB.getEmail());
        String jwtC = login(studentC.getEmail());
        String jwtIiitAdmin = login(iiitAdmin.getEmail());
        String jwtNitAdmin = login(nitAdmin.getEmail());

        LocalDate targetDate = LocalDate.now(INDIA_ZONE).plusDays(9);

        // Fetch student context for IIIT Trichy slots and pickup point.
        MvcResult ctxRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/context")
                                .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode ctx = objectMapper.readTree(
                ctxRes.getResponse().getContentAsString());

        String pickupId = ctx.get("pickupPoints").get(0).get("id").asText();

        String lunchSlotId = findSlotByCode(
                ctx.get("deliverySlots"),
                "LUNCH_DEFAULT")
                .get("id")
                .asText();

        // 1. Regular scheduled Lunch order below ₹2,000 is valid.
        // Scheduled orders have no minimum order value and do not
        // contribute to Flexible Off-Slot eligibility.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/orders")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "slotId", lunchSlotId,
                                        "pickupPointId", pickupId,
                                        "vendorId", "mock-dakshin-tiffins",
                                        "targetDeliveryDate", targetDate.toString(),
                                        "items", List.of(
                                                Map.of("itemId", "mdt-1", "quantity", 1)),
                                        "userConfirmed", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderMode").value("SCHEDULED_SLOT"));

        // A scheduled slot ID must not be accepted by the Flexible Off-Slot workflow.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/quote")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexQuotePayload(
                                        lunchSlotId,
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_SLOT_TYPE"));

        // 2. Quote a ₹1,100 Flexible Off-Slot order.
        // Quote calculation succeeds (HTTP 200), but the individual order
        // is not eligible because the food subtotal is not strictly above ₹2,000.

        MvcResult qRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/quote")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexQuotePayload(
                                        null,
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        5)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mockData").value(true))
                .andExpect(jsonPath("$.validForRequest").value(false))
                .andExpect(jsonPath("$.itemSubtotalInr").value(1100.00))
                .andExpect(jsonPath("$.eligibleOrderValueInr").value(1100.00))
                .andExpect(jsonPath("$.baseDeliveryFeeInr").value(15.00))
                .andExpect(jsonPath("$.additionalOffSlotFeeInr").value(24.00))
                .andExpect(jsonPath("$.totalEstimatedPayableInr").value(1139.00))
                .andExpect(jsonPath("$.currentCombinedDemandInr").value(0.00))
                .andExpect(jsonPath("$.projectedCombinedDemandInr").value(1100.00))
                .andExpect(jsonPath("$.thresholdSignalReached").value(false))
                .andReturn();

        assertThat(
                objectMapper.readTree(qRes.getResponse().getContentAsString())
                        .get("fulfillmentDisclaimer")
                        .asText())
                .containsIgnoringCase("individual orders above")
                .containsIgnoringCase("orders from other students do not combine");

        // Submitting the ₹1,100 order must be rejected.
        // A successful quote does not mean that the order is eligible.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        5)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFF_SLOT_MINIMUM_NOT_MET"));

        // Student A now submits a ₹2,200 individual food order.
        // This qualifies for review, but is not automatically fulfilled.

        MvcResult subARes = mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        10)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ELIGIBLE_FOR_REVIEW"))
                .andExpect(jsonPath("$.fulfillmentConfirmed").value(false))
                .andExpect(jsonPath("$.thresholdSignalReached").value(true))
                .andExpect(jsonPath("$.currentWindowCombinedDemandInr").value(2200.00))
                .andReturn();

        String reqAId = objectMapper
                .readTree(subARes.getResponse().getContentAsString())
                .get("id")
                .asText();

        // 3. A duplicate active request from Student A is rejected with HTTP 409.
        // Duplicate detection is independent of the new cart amount.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtA)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:30:00",
                                        "17:00:00",
                                        "msc-2",
                                        2)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("DUPLICATE_OFF_SLOT_REQUEST"));

        // 4. Student B's ₹1,100 order must be rejected.
        // Student A's ₹2,200 demand must not unlock Student B's order.

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        5)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OFF_SLOT_MINIMUM_NOT_MET"));

        // Student B submits their own ₹2,200 food order.
        // Both students are individually eligible for authorized review.
        // Fulfillment remains unconfirmed.

        MvcResult subBRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtB)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        10)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ELIGIBLE_FOR_REVIEW"))
                .andExpect(jsonPath("$.thresholdSignalReached").value(true))
                .andExpect(jsonPath("$.fulfillmentConfirmed").value(false))
                .andExpect(jsonPath("$.currentWindowCombinedDemandInr").value(4400.00))
                .andExpect(jsonPath("$.windowParticipatingStudentsCount").value(2))
                .andReturn();

        String reqBId = objectMapper
                .readTree(subBRes.getResponse().getContentAsString())
                .get("id")
                .asText();

        // A batch cannot be created before authorized fulfillment confirmation.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/batches")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "deliveryDate", targetDate.toString(),
                                        "requestIds", List.of(reqBId)))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("FULFILLMENT_CONFIRMATION_REQUIRED"));

        // 5. Cross-college isolation:
        // NIT Admin cannot inspect or confirm IIIT Trichy operations.

        mockMvc.perform(
                        get("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/overview")
                                .header("Authorization", "Bearer " + jwtNitAdmin))
                .andExpect(status().isForbidden());

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/requests/"
                                + reqBId
                                + "/review")
                                .header("Authorization", "Bearer " + jwtNitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "targetStatus", "CONFIRMED"))))
                .andExpect(status().isForbidden());

        // Student C submits an individually eligible ₹2,200 request,
        // then cancels it. Cancelled demand must be excluded.
        // Active combined demand therefore returns to ₹4,400.

        MvcResult subCRes = mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                .header("Authorization", "Bearer " + jwtC)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(flexSubmitPayload(
                                        pickupId,
                                        targetDate,
                                        "15:00:00",
                                        "16:30:00",
                                        "msc-2",
                                        10)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ELIGIBLE_FOR_REVIEW"))
                .andExpect(jsonPath("$.fulfillmentConfirmed").value(false))
                .andReturn();

        String reqCId = objectMapper
                .readTree(subCRes.getResponse().getContentAsString())
                .get("id")
                .asText();

        mockMvc.perform(
                        post("/api/v1/campus-ordering/flexible-off-slot/requests/"
                                + reqCId
                                + "/cancel")
                                .header("Authorization", "Bearer " + jwtC))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"))
                .andExpect(jsonPath("$.currentWindowCombinedDemandInr").value(4400.00));

        // 6. Rejecting a request requires a reason.
        // Rejecting Student A's request removes their ₹2,200 from active demand.
        // Student B's active ₹2,200 request remains.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/requests/"
                                + reqAId
                                + "/review")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "targetStatus", "REJECTED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("REJECTION_REASON_REQUIRED"));

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/requests/"
                                + reqAId
                                + "/review")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "targetStatus", "REJECTED",
                                        "reason", "Kitchen capacity unavailable for 15:00 window"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));

        // Confirm Student B's request through authorized campus operations.
        // Confirmation is a separate manual action; it is not automatic.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/requests/"
                                + reqBId
                                + "/review")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "targetStatus", "CONFIRMED",
                                        "reason", "Courier capacity arranged"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.fulfillmentConfirmed").value(true));

        // Create a separate Flexible Off-Slot delivery batch after confirmation.

        MvcResult batchRes = mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/batches")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of(
                                        "deliveryDate", targetDate.toString(),
                                        "operationalNotes", "Flexible Van 1",
                                        "requestIds", List.of(reqBId)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.batchMode").value("FLEXIBLE_OFF_SLOT"))
                .andExpect(jsonPath("$.requestCount").value(1))
                .andReturn();

        String batchId = objectMapper
                .readTree(batchRes.getResponse().getContentAsString())
                .get("id")
                .asText();

        // Progress the batch through the supported delivery stages.

        for (String nextSt : List.of(
                "PREPARING",
                "READY_FOR_DISPATCH",
                "DISPATCHED",
                "ARRIVED_AT_CAMPUS")) {

            mockMvc.perform(
                            patch("/api/v1/college-admin/colleges/"
                                    + IIIT_TRICHY_ID
                                    + "/flexible-off-slot/batches/"
                                    + batchId
                                    + "/status")
                                    .header("Authorization", "Bearer " + jwtIiitAdmin)
                                    .contentType(MediaType.APPLICATION_JSON)
                                    .content(objectMapper.writeValueAsString(
                                            Map.of("status", nextSt))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value(nextSt));
        }

        // A batch cannot be completed while its request is still uncollected.

        mockMvc.perform(
                        patch("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/batches/"
                                + batchId
                                + "/status")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(
                                        Map.of("status", "COMPLETED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("UNCOLLECTED_REQUESTS_REMAIN"));

        // Mark the confirmed request as completed after collection.

        mockMvc.perform(
                        post("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/requests/"
                                + reqBId
                                + "/mark-completed")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        // The batch can now be completed.

        mockMvc.perform(
                        patch("/api/v1/college-admin/colleges/"
                                + IIIT_TRICHY_ID
                                + "/flexible-off-slot/batches/"
                                + batchId
                                + "/status")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(
                                        Map.of("status", "COMPLETED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    @Test
    void handlesConcurrentFlexibleSubmissionsAndDuplicatePreventionSafely()
            throws Exception {

        LocalDate targetDate = LocalDate.now(INDIA_ZONE).plusDays(10);

        List<String> jwts = new ArrayList<>();

        for (int i = 0; i < 3; i++) {
            User s = createActiveUser(
                    "flex.conc." + i + "." + UUID.randomUUID() + "@iiitt.ac.in",
                    "Concurrent Flex " + i,
                    UserRole.STUDENT,
                    IIIT_TRICHY_ID);

            jwts.add(login(s.getEmail()));
        }

        MvcResult ctxRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/context")
                                .header("Authorization", "Bearer " + jwts.get(0)))
                .andExpect(status().isOk())
                .andReturn();

        String pickupId = objectMapper
                .readTree(ctxRes.getResponse().getContentAsString())
                .get("pickupPoints")
                .get(0)
                .get("id")
                .asText();

        // Three distinct students each submit their own ₹2,200 order.
        // Student 0 also submits a concurrent duplicate.
        // Each first submission qualifies individually, not because of pooling.

        String body = flexSubmitPayload(
                pickupId,
                targetDate,
                "15:00:00",
                "16:30:00",
                "msc-2",
                10);

        List<String> concurrentJwts = List.of(
                jwts.get(0),
                jwts.get(0),
                jwts.get(1),
                jwts.get(2));

        ExecutorService pool = Executors.newFixedThreadPool(4);

        CountDownLatch gate = new CountDownLatch(1);

        AtomicInteger okCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);

        List<Callable<Integer>> tasks = new ArrayList<>();

        for (String jwt : concurrentJwts) {
            tasks.add(() -> {
                gate.await(5, TimeUnit.SECONDS);

                MvcResult res = mockMvc.perform(
                                post("/api/v1/campus-ordering/flexible-off-slot/requests")
                                        .header("Authorization", "Bearer " + jwt)
                                        .contentType(MediaType.APPLICATION_JSON)
                                        .content(body))
                        .andReturn();

                int sc = res.getResponse().getStatus();

                if (sc == 200) {
                    okCount.incrementAndGet();
                } else if (sc == 409) {
                    conflictCount.incrementAndGet();
                }

                return sc;
            });
        }

        List<Future<Integer>> futures = new ArrayList<>();

        for (Callable<Integer> t : tasks) {
            futures.add(pool.submit(t));
        }

        gate.countDown();

        for (Future<Integer> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }

        pool.shutdown();

        // Three distinct students succeed; the duplicate is rejected.

        assertThat(okCount.get()).isEqualTo(3);
        assertThat(conflictCount.get()).isEqualTo(1);

        // The workspace can display combined demand for operations planning.
        // Combined demand must NOT independently unlock another student's order.
        // Each of the three accepted requests independently exceeds ₹2,000.
        // No request is automatically confirmed for fulfillment.

        MvcResult wsRes = mockMvc.perform(
                        get("/api/v1/campus-ordering/flexible-off-slot/workspace")
                                .param("date", targetDate.toString())
                                .header("Authorization", "Bearer " + jwts.get(1)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.selectedWindowSummary.combinedDemandInr")
                        .value(6600.00))
                .andExpect(jsonPath("$.selectedWindowSummary.participatingStudentsCount")
                        .value(3))
                .andExpect(jsonPath("$.selectedWindowSummary.thresholdSignalReached")
                        .value(false))
                .andExpect(jsonPath("$.selectedWindowSummary.confirmedRequestsCount")
                        .value(0))
                .andReturn();

        JsonNode myRequests = objectMapper
                .readTree(wsRes.getResponse().getContentAsString())
                .get("myRequests");

        assertThat(myRequests.get(0).get("status").asText())
                .isEqualTo(FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW.name());

        assertThat(myRequests.get(0).get("fulfillmentConfirmed").asBoolean())
                .isFalse();

        assertThat(flexibleRequestRepository.findAll().stream()
                .filter(r -> r.getRequestedDeliveryDate().equals(targetDate))
                .allMatch(r -> !r.isFulfillmentConfirmed()))
                .isTrue();
    }

    private String flexQuotePayload(
            String slotId,
            String pickupId,
            LocalDate date,
            String start,
            String end,
            String itemId,
            int qty) throws Exception {

        if (slotId == null) {
            return objectMapper.writeValueAsString(Map.of(
                    "pickupPointId", pickupId,
                    "vendorId", "mock-spice-courtyard",
                    "requestedDeliveryDate", date.toString(),
                    "requestedStartTime", start,
                    "requestedEndTime", end,
                    "items", List.of(Map.of(
                            "itemId", itemId,
                            "quantity", qty))));
        }

        return objectMapper.writeValueAsString(Map.of(
                "slotId", slotId,
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", date.toString(),
                "requestedStartTime", start,
                "requestedEndTime", end,
                "items", List.of(Map.of(
                        "itemId", itemId,
                        "quantity", qty))));
    }

    private String flexSubmitPayload(
            String pickupId,
            LocalDate date,
            String start,
            String end,
            String itemId,
            int qty) throws Exception {

        return objectMapper.writeValueAsString(Map.of(
                "pickupPointId", pickupId,
                "vendorId", "mock-spice-courtyard",
                "requestedDeliveryDate", date.toString(),
                "requestedStartTime", start,
                "requestedEndTime", end,
                "studentNote", "Off-slot lab dinner coordination",
                "userConfirmed", true,
                "items", List.of(Map.of(
                        "itemId", itemId,
                        "quantity", qty))));
    }

    private JsonNode findSlotByCode(JsonNode arr, String code) {
        for (JsonNode n : arr) {
            if (code.equals(n.get("slotCode").asText())) {
                return n;
            }
        }

        throw new AssertionError("Slot not found: " + code);
    }

    private User createActiveUser(
            String email,
            String name,
            UserRole role,
            UUID collegeId) {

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
            user.setStudentIdCode(
                    "FX-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Flexible Ops Admin");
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

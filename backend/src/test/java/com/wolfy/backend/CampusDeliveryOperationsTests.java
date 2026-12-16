package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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
import com.wolfy.backend.repository.CampusSlotOccurrenceRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.service.CampusDeliveryOperationsService;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Comprehensive Phase 5 integration tests covering recurring slot occurrence generation,
 * duplicate prevention, holidays/closures, cutoff enforcement, Wolfy operational batch lifecycle,
 * campus arrival vs individual collection, privacy, college isolation, and concurrency safety.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CampusDeliveryOperationsTests {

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
    private CampusSlotOccurrenceRepository occurrenceRepository;

    @Autowired
    private CampusDeliveryOperationsService operationsService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void recurringOccurrenceGenerationIsIdempotentAndRespectsAsiaKolkataLocalTimes() throws Exception {
        User student = createActiveUser(
                "ops.occ." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT, IIIT_TRICHY_ID, true);
        String jwt = login(student.getEmail());

        // Trigger initial context & occurrence generation
        mockMvc.perform(get("/api/v1/campus-ordering/slots/upcoming")
                        .param("days", "5")
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk());

        College iiit = collegeRepository.findById(IIIT_TRICHY_ID).orElseThrow();
        LocalDate from = LocalDate.now(INDIA_ZONE);
        LocalDate to = from.plusDays(5);
        long initialCount = occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(IIIT_TRICHY_ID, from, to)
                .size();
        assertThat(initialCount).isGreaterThanOrEqualTo(10);

        // Concurrent idempotent generation produces zero duplicates
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            CountDownLatch ready = new CountDownLatch(1);
            List<Callable<Integer>> tasks = new ArrayList<>();
            for (int i = 0; i < 4; i++) {
                tasks.add(() -> {
                    ready.await();
                    operationsService.generateUpcomingOccurrences(iiit, 5);
                    return 1;
                });
            }
            ready.countDown();
            for (Future<Integer> f : pool.invokeAll(tasks)) {
                assertThat(f.get()).isEqualTo(1);
            }
        } finally {
            pool.shutdown();
        }

        long afterConcurrentCount = occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(IIIT_TRICHY_ID, from, to)
                .size();
        assertThat(afterConcurrentCount).isEqualTo(initialCount);

        // Verify Asia/Kolkata cutoff timestamp accuracy & LocalTime round-trip
        MvcResult singleRes = mockMvc.perform(get("/api/v1/campus-ordering/slots/upcoming")
                        .param("days", "3")
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode arr = objectMapper.readTree(singleRes.getResponse().getContentAsString());
        JsonNode lunchTomorrow = findOccurrence(arr, "LUNCH_DEFAULT", from.plusDays(1));
        assertThat(lunchTomorrow.get("timezone").asText()).isEqualTo("Asia/Kolkata");
        assertThat(lunchTomorrow.get("startTime").asText()).isEqualTo("12:30:00");
        assertThat(lunchTomorrow.get("endTime").asText()).isEqualTo("14:00:00");

        Instant expectedCutoff = ZonedDateTime.of(from.plusDays(1), LocalTime.of(12, 30), INDIA_ZONE)
                .minusMinutes(30)
                .toInstant();
        assertThat(Instant.parse(lunchTomorrow.get("cutoffAt").asText())).isEqualTo(expectedCutoff);

        // Detail endpoint works for student
        mockMvc.perform(get("/api/v1/campus-ordering/slots/" + lunchTomorrow.get("id").asText())
                        .header("Authorization", "Bearer " + jwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slotCode").value("LUNCH_DEFAULT"));
    }

    @Test
    void enforcesHolidaysOccurrenceClosuresCutoffsAndOperatingDays() throws Exception {
        User student = createActiveUser(
                "ops.rules." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT, IIIT_TRICHY_ID, true);
        User admin = createActiveUser(
                "ops.admin." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.COLLEGE_ADMIN, IIIT_TRICHY_ID, true);
        String studentJwt = login(student.getEmail());
        String adminJwt = login(admin.getEmail());

        MvcResult ctxRes = mockMvc.perform(get("/api/v1/campus-ordering/context")
                        .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode ctx = objectMapper.readTree(ctxRes.getResponse().getContentAsString());
        String pickupId = ctx.get("pickupPoints").get(0).get("id").asText();
        String lunchSlotId = findByField(ctx.get("deliverySlots"), "slotCode", "LUNCH_DEFAULT").get("id").asText();

        // 1. Holiday exception blocks ordering for that date
        LocalDate holidayDate = LocalDate.now(INDIA_ZONE).plusDays(4);
        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/exceptions")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "exceptionDate", holidayDate.toString(),
                                "exceptionType", "HOLIDAY",
                                "reason", "Founder's Day Campus Holiday"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exceptionType").value("HOLIDAY"));

        mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + studentJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", lunchSlotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-dakshin-tiffins",
                                "targetDeliveryDate", holidayDate.toString(),
                                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                                "userConfirmed", true
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("SLOT_HOLIDAY_CLOSED"));

        // 2. Manual closure of specific occurrence with mandatory reason blocks ordering
        LocalDate closureDate = LocalDate.now(INDIA_ZONE).plusDays(5);
        MvcResult occListRes = mockMvc.perform(get("/api/v1/college-admin/campus-delivery/occurrences")
                        .param("days", "7")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode occList = objectMapper.readTree(occListRes.getResponse().getContentAsString());
        JsonNode occToClose = findOccurrence(occList, "LUNCH_DEFAULT", closureDate);

        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/occurrences/" + occToClose.get("id").asText() + "/close")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "reason", "Kitchen inspection shutdown",
                                "targetStatus", "CLOSED"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.openForOrdering").value(false));

        mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + studentJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", lunchSlotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-dakshin-tiffins",
                                "targetDeliveryDate", closureDate.toString(),
                                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                                "userConfirmed", true
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("OCCURRENCE_CLOSED"));

        // 3. Cutoff enforcement: create slot starting in 5 mins in IST with 60-min cutoff -> rejected
        ZonedDateTime nowIst = ZonedDateTime.now(INDIA_ZONE);
        if (nowIst.toLocalTime().isBefore(LocalTime.of(23, 30))) {
            LocalTime startSoon = nowIst.toLocalTime().plusMinutes(10);
            LocalTime endSoon = startSoon.plusMinutes(20);
            MvcResult slotRes = mockMvc.perform(post("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/slots")
                            .header("Authorization", "Bearer " + adminJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "slotCode", "CUTOFF_TEST_" + UUID.randomUUID().toString().substring(0, 6),
                                    "slotName", "Cutoff Test Slot",
                                    "slotType", "SCHEDULED_SLOT",
                                    "startTime", startSoon.format(DateTimeFormatter.ofPattern("HH:mm:ss")),
                                    "endTime", endSoon.format(DateTimeFormatter.ofPattern("HH:mm:ss")),
                                    "cutoffMinutesBefore", 60,
                                    "baseDeliveryFeeInr", 15,
                                    "verifiedStudentDeliveryFeeInr", 5,
                                    "verifiedStudentDiscountPct", 10
                            ))))
                    .andExpect(status().isOk())
                    .andReturn();
            String cutoffSlotId = objectMapper.readTree(slotRes.getResponse().getContentAsString()).get("id").asText();

            mockMvc.perform(post("/api/v1/campus-ordering/orders")
                            .header("Authorization", "Bearer " + studentJwt)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "slotId", cutoffSlotId,
                                    "pickupPointId", pickupId,
                                    "vendorId", "mock-dakshin-tiffins",
                                    "targetDeliveryDate", nowIst.toLocalDate().toString(),
                                    "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                                    "userConfirmed", true
                            ))))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("ORDER_CUTOFF_PASSED"));
        }

        // 4. Operating-day enforcement: create slot operating only on one specific day, order on different day -> rejected
        LocalDate tomorrow = LocalDate.now(INDIA_ZONE).plusDays(1);
        String otherDay = tomorrow.plusDays(1).getDayOfWeek().name();
        MvcResult weekdayRes = mockMvc.perform(post("/api/v1/college-admin/colleges/" + IIIT_TRICHY_ID + "/slots")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotCode", "DAY_TEST_" + UUID.randomUUID().toString().substring(0, 6),
                                "slotName", "Single Weekday Slot",
                                "slotType", "SCHEDULED_SLOT",
                                "startTime", "15:00:00",
                                "endTime", "16:30:00",
                                "cutoffMinutesBefore", 30,
                                "baseDeliveryFeeInr", 15,
                                "verifiedStudentDeliveryFeeInr", 5,
                                "verifiedStudentDiscountPct", 10,
                                "operatingDays", otherDay
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String weekdaySlotId = objectMapper.readTree(weekdayRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + studentJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", weekdaySlotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-dakshin-tiffins",
                                "targetDeliveryDate", tomorrow.toString(),
                                "items", List.of(Map.of("itemId", "mdt-1", "quantity", 1)),
                                "userConfirmed", true
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("SLOT_NOT_OPERATING_ON_DATE"));
    }

    @Test
    void batchLifecycleArrivalVsCollectionIsolationPrivacyAndConcurrencySafety() throws Exception {
        User studentA = createActiveUser(
                "ops.stA." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT, IIIT_TRICHY_ID, true);
        studentA.setDisplayName("Alice Campus Student");
        userRepository.save(studentA);

        User studentB = createActiveUser(
                "ops.stB." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.STUDENT, IIIT_TRICHY_ID, true);
        studentB.setDisplayName("Bob Secret Identity");
        userRepository.save(studentB);

        User iiitAdmin = createActiveUser(
                "ops.iiitadm." + UUID.randomUUID() + "@iiitt.ac.in", UserRole.COLLEGE_ADMIN, IIIT_TRICHY_ID, true);
        User nitAdmin = createActiveUser(
                "ops.nitadm." + UUID.randomUUID() + "@nitt.edu", UserRole.COLLEGE_ADMIN, NIT_TRICHY_ID, true);

        String jwtA = login(studentA.getEmail());
        String jwtB = login(studentB.getEmail());
        String jwtIiitAdmin = login(iiitAdmin.getEmail());
        String jwtNitAdmin = login(nitAdmin.getEmail());

        // Pick open occurrence for tomorrow Evening
        LocalDate tomorrow = LocalDate.now(INDIA_ZONE).plusDays(2);
        MvcResult upRes = mockMvc.perform(get("/api/v1/campus-ordering/slots/upcoming")
                        .param("days", "5")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode eveningOcc = findOccurrence(objectMapper.readTree(upRes.getResponse().getContentAsString()),
                "EVENING_DEFAULT", tomorrow);
        String occId = eveningOcc.get("id").asText();
        String slotId = eveningOcc.get("slotId").asText();
        String pickupId = eveningOcc.get("pickupPointId").asText();

        // Student A places ₹80 order (no minimum student count, well below ₹2,000, no Swiggy OAuth)
        MvcResult ordARes = mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + jwtA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", slotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-dakshin-tiffins",
                                "targetDeliveryDate", tomorrow.toString(),
                                "items", List.of(Map.of("itemId", "mdt-2", "quantity", 1)),
                                "userConfirmed", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.occurrenceId").value(occId))
                .andReturn();
        String orderAId = objectMapper.readTree(ordARes.getResponse().getContentAsString()).get("id").asText();

        // Student B places another order on same occurrence
        MvcResult ordBRes = mockMvc.perform(post("/api/v1/campus-ordering/orders")
                        .header("Authorization", "Bearer " + jwtB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "slotId", slotId,
                                "pickupPointId", pickupId,
                                "vendorId", "mock-night-owl-wok",
                                "targetDeliveryDate", tomorrow.toString(),
                                "items", List.of(Map.of("itemId", "mnow-3", "quantity", 1)),
                                "userConfirmed", true
                        ))))
                .andExpect(status().isOk())
                .andReturn();
        String orderBId = objectMapper.readTree(ordBRes.getResponse().getContentAsString()).get("id").asText();

        // Admin creates Batch 1 assigning Order A
        MvcResult batch1Res = mockMvc.perform(post("/api/v1/college-admin/campus-delivery/batches")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "occurrenceId", occId,
                                "operationalNotes", "Evening Crate #1",
                                "orderIds", List.of(orderAId)
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.batch.status").value("PLANNED"))
                .andExpect(jsonPath("$.batch.orderCount").value(1))
                .andReturn();
        String batch1Id = objectMapper.readTree(batch1Res.getResponse().getContentAsString())
                .get("batch").get("id").asText();

        // Create Batch 2 and verify Order A CANNOT be assigned to conflicting active batch
        MvcResult batch2Res = mockMvc.perform(post("/api/v1/college-admin/campus-delivery/batches")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("occurrenceId", occId))))
                .andExpect(status().isOk())
                .andReturn();
        String batch2Id = objectMapper.readTree(batch2Res.getResponse().getContentAsString())
                .get("batch").get("id").asText();

        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/batches/" + batch2Id + "/orders")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderIds", List.of(orderAId)))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("ORDER_ALREADY_BATCHED"));

        // Assign Order B to Batch 1
        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/batches/" + batch1Id + "/orders")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderIds", List.of(orderBId)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.batch.orderCount").value(2));

        // Invalid transition PLANNED -> DISPATCHED rejected
        mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch1Id + "/status")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "DISPATCHED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_BATCH_TRANSITION"));

        // Walk valid operational lifecycle through ARRIVED_AT_CAMPUS
        for (String next : List.of("PREPARING", "READY_FOR_DISPATCH", "DISPATCHED", "ARRIVED_AT_CAMPUS")) {
            mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch1Id + "/status")
                            .header("Authorization", "Bearer " + jwtIiitAdmin)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "status", next,
                                    "operationalNote", "Transition to " + next
                            ))))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.batch.status").value(next));
        }

        // CRITICAL: Campus arrival must put orders in AT_PICKUP_POINT — NOT DELIVERED!
        mockMvc.perform(get("/api/v1/campus-ordering/orders/" + orderAId + "/delivery-status")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.status").value("AT_PICKUP_POINT"))
                .andExpect(jsonPath("$.readyForCollection").value(true))
                .andExpect(jsonPath("$.collected").value(false))
                .andExpect(jsonPath("$.batchProgress.batchStatus").value("ARRIVED_AT_CAMPUS"))
                // Student privacy: must never leak Student B's identity!
                .andExpect(content().string(not(containsString("Bob Secret Identity"))));

        // Cannot complete batch while active orders are still AT_PICKUP_POINT
        mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch1Id + "/status")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("UNCOLLECTED_ORDERS_REMAIN"));

        // Collect Order A & Order B individually -> now DELIVERED, then COMPLETED succeeds
        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/orders/" + orderAId + "/mark-collected")
                        .header("Authorization", "Bearer " + jwtIiitAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"))
                .andExpect(jsonPath("$.collectedAt").isNotEmpty());

        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/orders/" + orderBId + "/mark-collected")
                        .header("Authorization", "Bearer " + jwtIiitAdmin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"));

        mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch1Id + "/status")
                        .header("Authorization", "Bearer " + jwtIiitAdmin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "COMPLETED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.batch.status").value("COMPLETED"))
                .andExpect(jsonPath("$.history.length()").value(6));

        // Timeline & Authorization Checks
        mockMvc.perform(get("/api/v1/campus-ordering/orders/" + orderAId + "/timeline")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").isNotEmpty());

        // Student A cannot view Student B's order timeline/delivery-status
        mockMvc.perform(get("/api/v1/campus-ordering/orders/" + orderBId + "/delivery-status")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/campus-ordering/orders/" + orderBId + "/timeline")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());

        // Student cannot access college admin delivery ops
        mockMvc.perform(get("/api/v1/college-admin/campus-delivery/overview")
                        .header("Authorization", "Bearer " + jwtA))
                .andExpect(status().isForbidden());

        // NIT Trichy College Admin cannot inspect or mutate IIIT Trichy batch or orders
        mockMvc.perform(get("/api/v1/college-admin/campus-delivery/batches/" + batch1Id)
                        .header("Authorization", "Bearer " + jwtNitAdmin))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/college-admin/campus-delivery/orders/" + orderAId + "/mark-collected")
                        .header("Authorization", "Bearer " + jwtNitAdmin))
                .andExpect(status().isForbidden());

        // Concurrent batch transitions on Batch 2 (PLANNED -> PREPARING vs CANCELLED simultaneously):
        // At least one wins with 200; any loser gets clean 400/409 (never 500 corrupting batch state)
        ExecutorService concurrentPool = Executors.newFixedThreadPool(2);
        try {
            CountDownLatch gate = new CountDownLatch(1);
            Callable<Integer> c1 = () -> {
                gate.await();
                return mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch2Id + "/status")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("status", "PREPARING"))))
                        .andReturn().getResponse().getStatus();
            };
            Callable<Integer> c2 = () -> {
                gate.await();
                return mockMvc.perform(patch("/api/v1/college-admin/campus-delivery/batches/" + batch2Id + "/status")
                                .header("Authorization", "Bearer " + jwtIiitAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("status", "CANCELLED"))))
                        .andReturn().getResponse().getStatus();
            };
            Future<Integer> r1 = concurrentPool.submit(c1);
            Future<Integer> r2 = concurrentPool.submit(c2);
            gate.countDown();
            int s1 = r1.get();
            int s2 = r2.get();
            assertThat(List.of(s1, s2)).contains(200);
            assertThat(s1).isIn(200, 400, 409);
            assertThat(s2).isIn(200, 400, 409);
        } finally {
            concurrentPool.shutdown();
        }
    }

    private JsonNode findOccurrence(JsonNode array, String slotCode, LocalDate date) {
        String dateStr = date.toString();
        for (JsonNode n : array) {
            if (slotCode.equals(n.get("slotCode").asText()) && dateStr.equals(n.get("deliveryDate").asText())) {
                return n;
            }
        }
        throw new AssertionError("Occurrence not found for " + slotCode + " on " + dateStr);
    }

    private JsonNode findByField(JsonNode array, String field, String value) {
        for (JsonNode n : array) {
            if (value.equals(n.get(field).asText())) {
                return n;
            }
        }
        throw new AssertionError("Entry not found for " + field + "=" + value);
    }

    private User createActiveUser(String email, UserRole role, UUID collegeId, boolean collegeVerified) {
        College college = collegeRepository.findById(collegeId).orElseThrow();
        if (college.getOnboardingStatus() != CollegeOnboardingStatus.VERIFIED) {
            college.setOnboardingStatus(CollegeOnboardingStatus.VERIFIED);
            college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
            college = collegeRepository.save(college);
        }
        User user = new User();
        user.setEmail(email);
        user.setDisplayName("Wolfy Ops User");
        user.setRole(role);
        user.setCollege(college);
        user.setPasswordHash(passwordEncoder.encode("WolfySecure123!"));
        user.setPhoneNumber("+91 9876543210");
        user.setAccountStatus(AccountStatus.ACTIVE);
        user.setEmailVerified(true);
        user.setEmailVerifiedAt(Instant.now());
        user.setCollegeVerified(collegeVerified);
        if (role == UserRole.STUDENT) {
            user.setStudentIdCode("OPS-" + UUID.randomUUID().toString().substring(0, 6));
        } else if (role == UserRole.COLLEGE_ADMIN) {
            user.setAdminDesignation("Campus Logistics Admin");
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

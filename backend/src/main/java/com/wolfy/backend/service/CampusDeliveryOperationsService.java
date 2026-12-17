package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.AssignBatchOrdersRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.BatchStatusHistoryView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryBatchDetailResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryBatchSummaryView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CampusDeliveryOverviewResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CloseOccurrenceRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CreateDeliveryBatchRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.CreateSlotExceptionRequest;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.OrderTimelineStepView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotExceptionView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.SlotOccurrenceView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.StudentBatchProgressView;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.StudentOrderDeliveryStatusResponse;
import com.wolfy.backend.api.dto.CampusDeliveryOpsDtos.UpdateBatchStatusRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusOrderView;
import com.wolfy.backend.domain.CampusBatchStatusHistory;
import com.wolfy.backend.domain.CampusDeliveryBatch;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusOrderStatusHistory;
import com.wolfy.backend.domain.CampusPickupPoint;
import com.wolfy.backend.domain.CampusSlotException;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import org.springframework.context.annotation.Lazy;
import com.wolfy.backend.repository.CampusBatchStatusHistoryRepository;
import com.wolfy.backend.repository.CampusDeliveryBatchRepository;
import com.wolfy.backend.repository.CampusDeliverySlotRepository;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CampusOrderStatusHistoryRepository;
import com.wolfy.backend.repository.CampusPickupPointRepository;
import com.wolfy.backend.repository.CampusSlotExceptionRepository;
import com.wolfy.backend.repository.CampusSlotOccurrenceRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Operational lifecycle service for Wolfy scheduled campus deliveries:
 * - Idempotent recurring slot occurrence generation & holiday/exception handling
 * - Order cutoff enforcement in college timezone (default Asia/Kolkata)
 * - Wolfy operational delivery batches (strictly isolated from external provider billing/pooling)
 * - Auditable batch & per-order status timelines separating campus arrival from student collection
 */
@Service
public class CampusDeliveryOperationsService {

    private static final int DEFAULT_HORIZON_DAYS = 7;
    private static final EnumSet<CampusOrderStatus> CANCELLED_ONLY = EnumSet.of(CampusOrderStatus.CANCELLED);

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final CampusPickupPointRepository pickupPointRepository;
    private final CampusDeliverySlotRepository slotRepository;
    private final CampusSlotExceptionRepository exceptionRepository;
    private final CampusSlotOccurrenceRepository occurrenceRepository;
    private final CampusDeliveryBatchRepository batchRepository;
    private final CampusBatchStatusHistoryRepository batchHistoryRepository;
    private final CampusOrderRepository orderRepository;
    private final CampusOrderStatusHistoryRepository orderHistoryRepository;
    private final OccurrencePersistenceHelper persistenceHelper;
    private final AuthAuditService auditService;
    private final CampusNotificationService notificationService;
    private final CampusPickupQrService pickupQrService;
    private final Clock clock;

    public CampusDeliveryOperationsService(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            CampusPickupPointRepository pickupPointRepository,
            CampusDeliverySlotRepository slotRepository,
            CampusSlotExceptionRepository exceptionRepository,
            CampusSlotOccurrenceRepository occurrenceRepository,
            CampusDeliveryBatchRepository batchRepository,
            CampusBatchStatusHistoryRepository batchHistoryRepository,
            CampusOrderRepository orderRepository,
            CampusOrderStatusHistoryRepository orderHistoryRepository,
            OccurrencePersistenceHelper persistenceHelper,
            AuthAuditService auditService,
            CampusNotificationService notificationService,
            @Lazy CampusPickupQrService pickupQrService,
            Clock clock) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.slotRepository = slotRepository;
        this.exceptionRepository = exceptionRepository;
        this.occurrenceRepository = occurrenceRepository;
        this.batchRepository = batchRepository;
        this.batchHistoryRepository = batchHistoryRepository;
        this.orderRepository = orderRepository;
        this.orderHistoryRepository = orderHistoryRepository;
        this.persistenceHelper = persistenceHelper;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.pickupQrService = pickupQrService;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Zone, Schedule Matching, Idempotent Occurrence Generation & Cutoff Validation
    // -------------------------------------------------------------------------

    public ZoneId resolveCollegeZone(College college) {
        String tz = college.getTimezone();
        if (tz == null || tz.isBlank()) {
            return ZoneId.of("Asia/Kolkata");
        }
        try {
            return ZoneId.of(tz.trim());
        } catch (Exception ex) {
            return ZoneId.of("Asia/Kolkata");
        }
    }

    public Set<DayOfWeek> parseOperatingDays(String operatingDaysCsv) {
        if (operatingDaysCsv == null || operatingDaysCsv.isBlank()) {
            return EnumSet.allOf(DayOfWeek.class);
        }
        Set<DayOfWeek> days = EnumSet.noneOf(DayOfWeek.class);
        for (String token : operatingDaysCsv.split(",")) {
            String trimmed = token.trim().toUpperCase();
            if (!trimmed.isEmpty()) {
                try {
                    days.add(DayOfWeek.valueOf(trimmed));
                } catch (IllegalArgumentException ex) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OPERATING_DAYS",
                            "Unsupported operating day: " + trimmed);
                }
            }
        }
        if (days.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OPERATING_DAYS",
                    "Provide at least one operating day of the week");
        }
        return days;
    }

    public String normalizeOperatingDaysCsv(String raw) {
        if (raw == null || raw.isBlank()) {
            return Arrays.stream(DayOfWeek.values()).map(DayOfWeek::name).collect(Collectors.joining(","));
        }
        Set<DayOfWeek> parsed = parseOperatingDays(raw);
        return Arrays.stream(DayOfWeek.values())
                .filter(parsed::contains)
                .map(DayOfWeek::name)
                .collect(Collectors.joining(","));
    }

    @Transactional
    public void generateUpcomingOccurrences(College college, int daysAhead) {
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        ZoneId zoneId = resolveCollegeZone(college);
        LocalDate startDate = LocalDate.now(clock.withZone(zoneId));
        LocalDate endDate = startDate.plusDays(Math.max(1, daysAhead));

        List<CampusDeliverySlot> activeSlots = slotRepository
                .findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(college.getId())
                .stream()
                .filter(s -> !s.isPaused())
                .toList();
        if (activeSlots.isEmpty()) {
            return;
        }

        List<CampusPickupPoint> activePickups = pickupPointRepository
                .findAllByCollegeIdAndActiveTrueOrderByDefaultPointDescNameAsc(college.getId());
        if (activePickups.isEmpty()) {
            return;
        }
        CampusPickupPoint fallbackPickup = activePickups.get(0);

        List<CampusSlotException> exceptions = exceptionRepository
                .findAllByCollegeIdAndExceptionDateBetweenOrderByExceptionDateAsc(college.getId(), startDate, endDate);

        for (LocalDate date = startDate; !date.isAfter(endDate); date = date.plusDays(1)) {
            final LocalDate currentDate = date;
            for (CampusDeliverySlot slot : activeSlots) {
                if (!operatesOnDate(slot, currentDate)) {
                    continue;
                }
                CampusPickupPoint pickup = resolveSlotPickup(slot, fallbackPickup);
                CampusSlotException matchingEx = findMatchingException(exceptions, slot.getId(), currentDate);
                persistenceHelper.findOrCreateOccurrence(
                        college.getId(), slot.getId(), pickup.getId(), currentDate, zoneId, matchingEx);
            }
        }
    }

    @Transactional
    public CampusSlotOccurrence resolveAndValidateOccurrenceForOrdering(
            College college,
            CampusDeliverySlot slot,
            LocalDate targetDate) {
        ZoneId zoneId = resolveCollegeZone(college);
        LocalDate today = LocalDate.now(clock.withZone(zoneId));
        if (targetDate.isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PAST_DELIVERY_DATE",
                    "Orders cannot be placed for past delivery dates");
        }
        if (!slot.isActive() || slot.isPaused()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SLOT_PAUSED_OR_INACTIVE",
                    "Selected delivery slot is paused or inactive");
        }
        if (!operatesOnDate(slot, targetDate)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SLOT_NOT_OPERATING_ON_DATE",
                    "Selected delivery slot is not scheduled to operate on " + targetDate);
        }

        List<CampusSlotException> exceptions = exceptionRepository
                .findAllByCollegeIdAndExceptionDate(college.getId(), targetDate);
        CampusSlotException matchingException = findMatchingException(exceptions, slot.getId(), targetDate);
        if (matchingException != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SLOT_HOLIDAY_CLOSED",
                    "Ordering closed for " + targetDate + ": " + matchingException.getReason());
        }

        CampusPickupPoint fallbackPickup = pickupPointRepository
                .findAllByCollegeIdAndActiveTrueOrderByDefaultPointDescNameAsc(college.getId())
                .stream()
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "NO_ACTIVE_PICKUP_POINT",
                        "No active campus pickup point configured"));

        CampusSlotOccurrence persisted = persistenceHelper.findOrCreateOccurrence(
                college.getId(),
                slot.getId(),
                resolveSlotPickup(slot, fallbackPickup).getId(),
                targetDate,
                zoneId,
                null);
        CampusSlotOccurrence occurrence = occurrenceRepository.findById(persisted.getId()).orElse(persisted);

        if (occurrence.getStatus() != SlotOccurrenceStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OCCURRENCE_CLOSED",
                    occurrence.getClosureReason() != null
                            ? "Delivery occurrence closed: " + occurrence.getClosureReason()
                            : "Delivery occurrence is not open for ordering");
        }

        Instant now = Instant.now(clock);
        if (now.isAfter(occurrence.getCutoffAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_CUTOFF_PASSED",
                    "Order cutoff (" + occurrence.getCutoffAt() + ") has passed for " + targetDate);
        }
        return occurrence;
    }

    // -------------------------------------------------------------------------
    // Order Status History (Notification-ready, no fabricated notifications)
    // -------------------------------------------------------------------------

    public void recordOrderHistory(
            CampusOrder order,
            UUID actorUserId,
            String actorEmail,
            String actorRole,
            CampusOrderStatus previousStatus,
            CampusOrderStatus newStatus,
            String milestoneLabel,
            String note) {
        CampusOrderStatusHistory entry = new CampusOrderStatusHistory();
        entry.setOrder(order);
        entry.setActorUserId(actorUserId);
        entry.setActorEmail(actorEmail);
        entry.setActorRole(actorRole);
        entry.setPreviousStatus(previousStatus);
        entry.setNewStatus(newStatus);
        entry.setMilestoneLabel(milestoneLabel);
        entry.setNote(note);
        orderHistoryRepository.save(entry);
    }

    // -------------------------------------------------------------------------
    // Student Endpoints (Upcoming Slots, Timeline & Privacy-Safe Progress)
    // -------------------------------------------------------------------------

    @Transactional
    public List<SlotOccurrenceView> getUpcomingOccurrencesForStudent(WolfyPrincipal principal, int daysAhead) {
        User student = loadUserWithCollege(principal.userId());
        College college = requireCollege(student);
        generateUpcomingOccurrences(college, daysAhead);

        ZoneId zoneId = resolveCollegeZone(college);
        LocalDate from = LocalDate.now(clock.withZone(zoneId));
        LocalDate to = from.plusDays(Math.max(1, daysAhead));
        Instant now = Instant.now(clock);

        return occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(college.getId(), from, to)
                .stream()
                .map(occ -> toOccurrenceView(occ, now, null))
                .toList();
    }

    @Transactional
    public SlotOccurrenceView getOccurrenceForStudent(WolfyPrincipal principal, UUID occurrenceId) {
        User student = loadUserWithCollege(principal.userId());
        College college = requireCollege(student);
        CampusSlotOccurrence occ = occurrenceRepository
                .findWithDetailsByIdAndCollegeId(occurrenceId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Delivery occurrence does not belong to your college"));
        return toOccurrenceView(occ, Instant.now(clock), null);
    }

    @Transactional(readOnly = true)
    public List<OrderTimelineStepView> getStudentOrderTimeline(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = requireStudentOwnedOrder(principal.userId(), orderId);
        return orderHistoryRepository.findAllByOrderIdOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(OrderTimelineStepView::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public StudentOrderDeliveryStatusResponse getStudentOrderDeliveryStatus(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = requireStudentOwnedOrder(principal.userId(), orderId);
        List<OrderTimelineStepView> timeline = orderHistoryRepository
                .findAllByOrderIdOrderByCreatedAtAsc(order.getId())
                .stream()
                .map(OrderTimelineStepView::from)
                .toList();

        CampusDeliveryBatch batch = order.getDeliveryBatch();
        StudentBatchProgressView batchProgress = batch == null ? null : new StudentBatchProgressView(
                batch.getBatchReference(),
                batch.getStatus(),
                friendlyBatchStageLabel(batch.getStatus()),
                batch.getWindowStart(),
                batch.getWindowEnd()
        );

        String title;
        String description;
        switch (order.getStatus()) {
            case PLACED -> {
                title = "Order placed";
                description = "Scheduled for " + order.getSlot().getSlotName()
                        + " on " + order.getTargetDeliveryDate() + ".";
            }
            case CONFIRMED -> {
                title = batch != null && batch.getStatus() == CampusDeliveryBatchStatus.READY_FOR_DISPATCH
                        ? "Preparing / ready for dispatch"
                        : "Order confirmed & preparing";
                description = "Your meal is scheduled for preparation ahead of your campus slot window.";
            }
            case OUT_FOR_DELIVERY -> {
                title = "Dispatched to campus";
                description = "Your delivery batch is on the way to " + order.getPickupPoint().getName() + ".";
            }
            case AT_PICKUP_POINT -> {
                title = "Ready for collection at campus pickup point";
                description = "Food has arrived at " + order.getPickupPoint().getName()
                        + ". Present your order number " + order.getOrderNumber() + " to collect.";
            }
            case DELIVERED -> {
                title = "Collected / delivered";
                description = "Order handed over at " + order.getPickupPoint().getName() + ".";
            }
            case CANCELLED -> {
                title = "Cancelled";
                description = "This campus order was cancelled.";
            }
            default -> {
                title = order.getStatus().name();
                description = "";
            }
        }

        String pickupInstructions = order.getPickupPoint().getLandmarkDetails() != null
                ? order.getPickupPoint().getName() + " — " + order.getPickupPoint().getLandmarkDetails()
                : order.getPickupPoint().getName();

        return new StudentOrderDeliveryStatusResponse(
                CampusOrderView.from(order),
                title,
                description,
                pickupInstructions,
                order.getStatus() == CampusOrderStatus.AT_PICKUP_POINT,
                order.getStatus() == CampusOrderStatus.DELIVERED,
                batchProgress,
                timeline
        );
    }

    // -------------------------------------------------------------------------
    // College Administrator Delivery Operations (College-Isolated & Audited)
    // -------------------------------------------------------------------------

    @Transactional
    public CampusDeliveryOverviewResponse getDeliveryOverviewForAdmin(WolfyPrincipal principal, int daysAhead) {
        College college = requireAdminCollege(principal);
        generateUpcomingOccurrences(college, daysAhead);

        ZoneId zoneId = resolveCollegeZone(college);
        LocalDate today = LocalDate.now(clock.withZone(zoneId));
        LocalDate to = today.plusDays(Math.max(1, daysAhead));
        Instant now = Instant.now(clock);

        List<SlotOccurrenceView> occurrences = occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(college.getId(), today, to)
                .stream()
                .map(occ -> toOccurrenceView(
                        occ,
                        now,
                        orderRepository.countByCollegeIdAndOccurrenceIdAndStatusNotIn(
                                college.getId(), occ.getId(), CANCELLED_ONLY)))
                .toList();

        List<CampusDeliveryBatchSummaryView> batches = batchRepository
                .findAllByCollegeIdAndBatchModeOrderByDeliveryDateDescWindowStartAscCreatedAtDesc(
                        college.getId(), CampusSlotType.SCHEDULED_SLOT)
                .stream()
                .map(this::toBatchSummaryView)
                .toList();

        List<CampusOrder> allCollegeOrders = orderRepository.findAllByCollegeIdOrderByCreatedAtDesc(college.getId());
        List<CampusOrderView> orderViews = allCollegeOrders.stream().map(CampusOrderView::from).toList();
        List<CampusOrderView> unassigned = allCollegeOrders.stream()
                .filter(o -> o.getDeliveryBatch() == null
                        && o.getStatus() != CampusOrderStatus.CANCELLED
                        && o.getStatus() != CampusOrderStatus.DELIVERED)
                .map(CampusOrderView::from)
                .toList();

        long awaitingArrival = allCollegeOrders.stream()
                .filter(o -> o.getStatus() == CampusOrderStatus.PLACED
                        || o.getStatus() == CampusOrderStatus.CONFIRMED
                        || o.getStatus() == CampusOrderStatus.OUT_FOR_DELIVERY)
                .count();
        long atPickup = allCollegeOrders.stream()
                .filter(o -> o.getStatus() == CampusOrderStatus.AT_PICKUP_POINT)
                .count();
        long completed = allCollegeOrders.stream()
                .filter(o -> o.getStatus() == CampusOrderStatus.DELIVERED)
                .count();
        long cancelled = allCollegeOrders.stream()
                .filter(o -> o.getStatus() == CampusOrderStatus.CANCELLED)
                .count();

        List<SlotExceptionView> exceptions = exceptionRepository
                .findAllByCollegeIdAndExceptionDateBetweenOrderByExceptionDateAsc(college.getId(), today, to)
                .stream()
                .map(this::toExceptionView)
                .toList();

        return new CampusDeliveryOverviewResponse(
                college.getId(),
                college.getName(),
                zoneId.getId(),
                today,
                awaitingArrival,
                atPickup,
                completed,
                cancelled,
                occurrences,
                batches,
                unassigned,
                orderViews,
                exceptions
        );
    }

    @Transactional
    public List<SlotOccurrenceView> listOccurrencesForAdmin(WolfyPrincipal principal, int daysAhead) {
        College college = requireAdminCollege(principal);
        generateUpcomingOccurrences(college, daysAhead);
        ZoneId zoneId = resolveCollegeZone(college);
        LocalDate today = LocalDate.now(clock.withZone(zoneId));
        LocalDate to = today.plusDays(Math.max(1, daysAhead));
        Instant now = Instant.now(clock);

        return occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(college.getId(), today, to)
                .stream()
                .map(occ -> toOccurrenceView(
                        occ,
                        now,
                        orderRepository.countByCollegeIdAndOccurrenceIdAndStatusNotIn(
                                college.getId(), occ.getId(), CANCELLED_ONLY)))
                .toList();
    }

    @Transactional
    public SlotOccurrenceView closeOccurrence(
            WolfyPrincipal principal,
            UUID occurrenceId,
            CloseOccurrenceRequest request,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusSlotOccurrence occ = occurrenceRepository
                .findWithDetailsByIdAndCollegeId(occurrenceId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Slot occurrence does not belong to your assigned college"));

        SlotOccurrenceStatus nextStatus = request.targetStatus() == SlotOccurrenceStatus.CANCELLED
                ? SlotOccurrenceStatus.CANCELLED
                : SlotOccurrenceStatus.CLOSED;
        occ.setStatus(nextStatus);
        occ.setClosureReason(request.reason().trim());
        occ.setClosedBy(principal.userId());
        occ.setClosedAt(Instant.now(clock));
        CampusSlotOccurrence saved = occurrenceRepository.save(occ);

        auditService.record(principal.userId(), "CAMPUS_OCCURRENCE_" + nextStatus.name(), principal.email(), ipAddress,
                "College=" + college.getId() + ", occurrence=" + saved.getId()
                        + ", date=" + saved.getDeliveryDate() + ", reason=" + saved.getClosureReason());
        List<User> affectedStudents = userRepository.findAllByCollegeIdAndRoleOrderByCreatedAtDesc(
                college.getId(), UserRole.STUDENT);
        notificationService.notifySlotClosureOrHoliday(college, saved, affectedStudents, saved.getClosureReason());
        return toOccurrenceView(
                saved,
                Instant.now(clock),
                orderRepository.countByCollegeIdAndOccurrenceIdAndStatusNotIn(
                        college.getId(), saved.getId(), CANCELLED_ONLY));
    }

    @Transactional
    public SlotExceptionView createSlotException(
            WolfyPrincipal principal,
            CreateSlotExceptionRequest request,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusDeliverySlot slot = null;
        if (request.slotId() != null) {
            slot = slotRepository.findByIdAndCollegeId(request.slotId(), college.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                            "Target delivery slot does not belong to your assigned college"));
        }

        CampusSlotException ex = new CampusSlotException();
        ex.setCollege(college);
        ex.setSlot(slot);
        ex.setExceptionDate(request.exceptionDate());
        ex.setExceptionType(request.exceptionType());
        ex.setReason(request.reason().trim());
        ex.setCreatedBy(principal.userId());
        CampusSlotException saved = exceptionRepository.save(ex);

        // Close any already-materialized matching OPEN occurrences for that date
        List<CampusSlotOccurrence> dateOccurrences = occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(
                        college.getId(), request.exceptionDate(), request.exceptionDate());
        for (CampusSlotOccurrence occ : dateOccurrences) {
            boolean matches = slot == null || occ.getSlot().getId().equals(slot.getId());
            if (matches && occ.getStatus() == SlotOccurrenceStatus.OPEN) {
                occ.setStatus(SlotOccurrenceStatus.CLOSED);
                occ.setClosureReason(saved.getExceptionType() + ": " + saved.getReason());
                occ.setClosedBy(principal.userId());
                occ.setClosedAt(Instant.now(clock));
                occurrenceRepository.save(occ);
            }
        }

        auditService.record(principal.userId(), "CAMPUS_SLOT_EXCEPTION_CREATED", principal.email(), ipAddress,
                "College=" + college.getId() + ", date=" + saved.getExceptionDate()
                        + ", type=" + saved.getExceptionType() + ", reason=" + saved.getReason());
        return toExceptionView(saved);
    }

    @Transactional
    public CampusDeliveryBatchDetailResponse createBatch(
            WolfyPrincipal principal,
            CreateDeliveryBatchRequest request,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusSlotOccurrence occ = occurrenceRepository
                .findWithDetailsByIdAndCollegeId(request.occurrenceId(), college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Slot occurrence does not belong to your assigned college"));

        CampusPickupPoint pickupPoint = request.pickupPointId() != null
                ? pickupPointRepository.findByIdAndCollegeId(request.pickupPointId(), college.getId())
                        .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                                "Pickup point does not belong to your assigned college"))
                : occ.getPickupPoint();

        CampusDeliveryBatch batch = new CampusDeliveryBatch();
        batch.setBatchReference("BCH-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        batch.setCollege(college);
        batch.setOccurrence(occ);
        batch.setSlot(occ.getSlot());
        batch.setPickupPoint(pickupPoint);
        batch.setDeliveryDate(occ.getDeliveryDate());
        batch.setWindowStart(occ.getStartTime());
        batch.setWindowEnd(occ.getEndTime());
        batch.setVendorId(request.vendorId() != null && !request.vendorId().isBlank() ? request.vendorId().trim() : null);
        batch.setVendorName(request.vendorName() != null && !request.vendorName().isBlank() ? request.vendorName().trim() : null);
        batch.setBatchMode(occ.getSlot().getSlotType());
        batch.setStatus(CampusDeliveryBatchStatus.PLANNED);
        batch.setOperationalNotes(
                request.operationalNotes() != null && !request.operationalNotes().isBlank()
                        ? request.operationalNotes().trim()
                        : null);
        batch.setCreatedBy(principal.userId());

        CampusDeliveryBatch saved = batchRepository.save(batch);
        recordBatchHistory(saved, principal, null, CampusDeliveryBatchStatus.PLANNED, saved.getOperationalNotes());

        if (request.orderIds() != null && !request.orderIds().isEmpty()) {
            assignOrdersInternal(principal, college, saved, request.orderIds(), ipAddress);
        }

        auditService.record(principal.userId(), "CAMPUS_BATCH_CREATED", principal.email(), ipAddress,
                "College=" + college.getId() + ", batch=" + saved.getBatchReference()
                        + ", date=" + saved.getDeliveryDate());
        return getBatchDetail(principal, saved.getId());
    }

    @Transactional
    public CampusDeliveryBatchDetailResponse assignOrdersToBatch(
            WolfyPrincipal principal,
            UUID batchId,
            AssignBatchOrdersRequest request,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusDeliveryBatch batch = batchRepository
                .findWithDetailsByIdAndCollegeId(batchId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Delivery batch does not belong to your assigned college"));
        assignOrdersInternal(principal, college, batch, request.orderIds(), ipAddress);
        return getBatchDetail(principal, batch.getId());
    }

    @Transactional
    public CampusDeliveryBatchDetailResponse updateBatchStatus(
            WolfyPrincipal principal,
            UUID batchId,
            UpdateBatchStatusRequest request,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusDeliveryBatch batch = batchRepository
                .findWithDetailsByIdAndCollegeId(batchId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Delivery batch does not belong to your assigned college"));

        CampusDeliveryBatchStatus previous = batch.getStatus();
        CampusDeliveryBatchStatus next = request.status();
        if (!previous.canTransitionTo(next)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BATCH_TRANSITION",
                    "Cannot transition batch from " + previous + " to " + next);
        }

        List<CampusOrder> assignedOrders = orderRepository.findAllByDeliveryBatchIdOrderByCreatedAtAsc(batch.getId());

        if (next == CampusDeliveryBatchStatus.COMPLETED) {
            boolean hasUncollected = assignedOrders.stream()
                    .anyMatch(o -> o.getStatus() != CampusOrderStatus.DELIVERED
                            && o.getStatus() != CampusOrderStatus.CANCELLED);
            if (hasUncollected) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNCOLLECTED_ORDERS_REMAIN",
                        "Cannot complete batch until every active student order is individually marked collected/delivered");
            }
        }

        batch.setStatus(next);
        if (request.operationalNote() != null && !request.operationalNote().isBlank()) {
            batch.setOperationalNotes(request.operationalNote().trim());
        }
        CampusDeliveryBatch savedBatch = batchRepository.saveAndFlush(batch);

        recordBatchHistory(savedBatch, principal, previous, next, request.operationalNote());
        syncOrdersWithBatchTransition(savedBatch, assignedOrders, principal, next, request.operationalNote());

        auditService.record(principal.userId(), "CAMPUS_BATCH_STATUS_UPDATED", principal.email(), ipAddress,
                "Batch=" + savedBatch.getBatchReference() + ", " + previous + " -> " + next);
        return getBatchDetail(principal, savedBatch.getId());
    }

    @Transactional(readOnly = true)
    public List<CampusDeliveryBatchSummaryView> listBatchesForAdmin(WolfyPrincipal principal) {
        College college = requireAdminCollege(principal);
        return batchRepository
                .findAllByCollegeIdAndBatchModeOrderByDeliveryDateDescWindowStartAscCreatedAtDesc(
                        college.getId(), CampusSlotType.SCHEDULED_SLOT)
                .stream()
                .map(this::toBatchSummaryView)
                .toList();
    }

    @Transactional(readOnly = true)
    public CampusDeliveryBatchDetailResponse getBatchDetail(WolfyPrincipal principal, UUID batchId) {
        College college = requireAdminCollege(principal);
        CampusDeliveryBatch batch = batchRepository
                .findWithDetailsByIdAndCollegeId(batchId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Delivery batch does not belong to your assigned college"));

        List<CampusOrderView> orders = orderRepository.findAllByDeliveryBatchIdOrderByCreatedAtAsc(batch.getId())
                .stream()
                .map(CampusOrderView::from)
                .toList();
        List<BatchStatusHistoryView> history = batchHistoryRepository.findAllByBatchIdOrderByCreatedAtAsc(batch.getId())
                .stream()
                .map(BatchStatusHistoryView::from)
                .toList();
        return new CampusDeliveryBatchDetailResponse(toBatchSummaryView(batch), orders, history);
    }

    @Transactional
    public CampusOrderView markOrderCollected(
            WolfyPrincipal principal,
            UUID orderId,
            String note,
            String ipAddress) {
        College college = requireAdminCollege(principal);
        CampusOrder order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Campus order was not found"));
        if (!order.getCollege().getId().equals(college.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only collect orders belonging to their assigned college");
        }
        if (order.getStatus() == CampusOrderStatus.CANCELLED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORDER_STATE",
                    "Cancelled orders cannot be marked collected");
        }
        if (order.getStatus() == CampusOrderStatus.DELIVERED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ALREADY_COLLECTED",
                    "Order is already marked collected/delivered");
        }
        if (order.getStatus() != CampusOrderStatus.AT_PICKUP_POINT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_NOT_AT_PICKUP_POINT",
                    "Order must reach AT_PICKUP_POINT before being marked individually collected");
        }

        CampusOrderStatus prev = order.getStatus();
        order.setStatus(CampusOrderStatus.DELIVERED);
        order.setCollectedAt(Instant.now(clock));
        order.setCollectedByAdminId(principal.userId());
        CampusOrder saved = orderRepository.saveAndFlush(order);

        recordOrderHistory(
                saved,
                principal.userId(),
                principal.email(),
                principal.role().name(),
                prev,
                CampusOrderStatus.DELIVERED,
                "Collected / delivered",
                note != null && !note.isBlank() ? note.trim() : "Collected at campus pickup point");

        auditService.record(principal.userId(), "CAMPUS_ORDER_MARKED_COLLECTED", principal.email(), ipAddress,
                "College=" + college.getId() + ", order=" + saved.getOrderNumber());
        notificationService.notifyOrderLifecycle(saved, NotificationCategory.ORDER_COLLECTED, "MANUAL",
                note != null && !note.isBlank() ? note.trim() : "Marked collected at pickup point");
        return CampusOrderView.from(saved);
    }

    // -------------------------------------------------------------------------
    // Internal Helpers
    // -------------------------------------------------------------------------

    private void assignOrdersInternal(
            WolfyPrincipal principal,
            College college,
            CampusDeliveryBatch batch,
            List<UUID> orderIds,
            String ipAddress) {
        if (batch.getStatus() != CampusDeliveryBatchStatus.PLANNED
                && batch.getStatus() != CampusDeliveryBatchStatus.PREPARING
                && batch.getStatus() != CampusDeliveryBatchStatus.READY_FOR_DISPATCH) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_NOT_ACCEPTING_ORDERS",
                    "Orders can only be assigned while a batch is PLANNED, PREPARING, or READY_FOR_DISPATCH");
        }

        for (UUID orderId : orderIds) {
            CampusOrder order = orderRepository.findWithDetailsById(orderId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND",
                            "Order " + orderId + " was not found"));

            if (!order.getCollege().getId().equals(college.getId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Order " + order.getOrderNumber() + " does not belong to your college");
            }
            if (order.getOrderMode() != batch.getBatchMode()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_MODE_MISMATCH",
                        "Order " + order.getOrderNumber() + " cannot be assigned to a batch of mode "
                                + batch.getBatchMode());
            }
            if (order.getStatus() == CampusOrderStatus.CANCELLED || order.getStatus() == CampusOrderStatus.DELIVERED) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORDER_STATE",
                        "Order " + order.getOrderNumber() + " cannot be assigned in status " + order.getStatus());
            }
            boolean sameSlotAndDate = order.getSlot().getId().equals(batch.getSlot().getId())
                    && order.getTargetDeliveryDate().equals(batch.getDeliveryDate());
            boolean sameOccurrence = order.getOccurrence() == null
                    || order.getOccurrence().getId().equals(batch.getOccurrence().getId());
            if (!sameSlotAndDate || !sameOccurrence) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "OCCURRENCE_MISMATCH",
                        "Order " + order.getOrderNumber() + " belongs to a different delivery slot/date");
            }
            if (!order.getPickupPoint().getId().equals(batch.getPickupPoint().getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "PICKUP_POINT_MISMATCH",
                        "Order " + order.getOrderNumber() + " uses a different campus pickup point");
            }
            if (batch.getVendorId() != null && !batch.getVendorId().equals(order.getVendorId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VENDOR_MISMATCH",
                        "Order " + order.getOrderNumber() + " belongs to a different food provider");
            }

            CampusDeliveryBatch existingBatch = order.getDeliveryBatch();
            if (existingBatch != null
                    && !existingBatch.getId().equals(batch.getId())
                    && existingBatch.getStatus() != CampusDeliveryBatchStatus.CANCELLED) {
                throw new ApiException(HttpStatus.CONFLICT, "ORDER_ALREADY_BATCHED",
                        "Order " + order.getOrderNumber() + " is already assigned to active batch "
                                + existingBatch.getBatchReference());
            }

            order.setDeliveryBatch(batch);
            if (order.getOccurrence() == null) {
                order.setOccurrence(batch.getOccurrence());
            }

            if (order.getStatus() == CampusOrderStatus.PLACED
                    && (batch.getStatus() == CampusDeliveryBatchStatus.PREPARING
                    || batch.getStatus() == CampusDeliveryBatchStatus.READY_FOR_DISPATCH)) {
                order.setStatus(CampusOrderStatus.CONFIRMED);
                recordOrderHistory(
                        order,
                        principal.userId(),
                        principal.email(),
                        principal.role().name(),
                        CampusOrderStatus.PLACED,
                        CampusOrderStatus.CONFIRMED,
                        "Order confirmed",
                        "Assigned to operational batch " + batch.getBatchReference());
            } else {
                recordOrderHistory(
                        order,
                        principal.userId(),
                        principal.email(),
                        principal.role().name(),
                        order.getStatus(),
                        order.getStatus(),
                        "Assigned to delivery batch",
                        "Added to Wolfy batch " + batch.getBatchReference());
            }
            orderRepository.saveAndFlush(order);
        }

        auditService.record(principal.userId(), "CAMPUS_BATCH_ORDERS_ASSIGNED", principal.email(), ipAddress,
                "Batch=" + batch.getBatchReference() + ", orderCount=" + orderIds.size());
    }

    private void syncOrdersWithBatchTransition(
            CampusDeliveryBatch batch,
            List<CampusOrder> assignedOrders,
            WolfyPrincipal principal,
            CampusDeliveryBatchStatus next,
            String note) {
        for (CampusOrder order : assignedOrders) {
            if (order.getOrderMode() != batch.getBatchMode()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_MODE_MISMATCH",
                        "Order " + order.getOrderNumber() + " cannot be assigned to a batch of mode "
                                + batch.getBatchMode());
            }
            if (order.getStatus() == CampusOrderStatus.CANCELLED || order.getStatus() == CampusOrderStatus.DELIVERED) {
                continue;
            }
            CampusOrderStatus prev = order.getStatus();
            switch (next) {
                case PREPARING -> {
                    CampusOrderStatus target = prev == CampusOrderStatus.PLACED ? CampusOrderStatus.CONFIRMED : prev;
                    order.setStatus(target);
                    orderRepository.save(order);
                    recordOrderHistory(order, principal.userId(), principal.email(), principal.role().name(),
                            prev, target, "Preparing / being coordinated",
                            note != null ? note : "Batch " + batch.getBatchReference() + " entered preparation");
                    notificationService.notifyOrderLifecycle(order,
                            prev == CampusOrderStatus.PLACED ? NotificationCategory.ORDER_CONFIRMED : NotificationCategory.ORDER_PREPARING,
                            "BATCH:" + batch.getBatchReference() + ":" + next.name(), note);
                }
                case READY_FOR_DISPATCH -> {
                    CampusOrderStatus target = prev == CampusOrderStatus.PLACED ? CampusOrderStatus.CONFIRMED : prev;
                    order.setStatus(target);
                    orderRepository.save(order);
                    recordOrderHistory(order, principal.userId(), principal.email(), principal.role().name(),
                            prev, target, "Preparing / being coordinated",
                            note != null ? note : "Batch " + batch.getBatchReference() + " ready for dispatch");
                    notificationService.notifyOrderLifecycle(order, NotificationCategory.ORDER_PREPARING,
                            "BATCH:" + batch.getBatchReference() + ":READY", note);
                }
                case DISPATCHED -> {
                    order.setStatus(CampusOrderStatus.OUT_FOR_DELIVERY);
                    orderRepository.save(order);
                    recordOrderHistory(order, principal.userId(), principal.email(), principal.role().name(),
                            prev, CampusOrderStatus.OUT_FOR_DELIVERY, "Dispatched",
                            note != null ? note : "Batch " + batch.getBatchReference() + " dispatched to campus");
                    notificationService.notifyOrderLifecycle(order, NotificationCategory.BATCH_DISPATCHED,
                            "BATCH:" + batch.getBatchReference() + ":DISPATCHED", note);
                }
                case ARRIVED_AT_CAMPUS -> {
                    // Campus arrival updates order to AT_PICKUP_POINT — NEVER marks it DELIVERED automatically!
                    order.setStatus(CampusOrderStatus.AT_PICKUP_POINT);
                    CampusOrder arrived = orderRepository.saveAndFlush(order);
                    pickupQrService.ensureTokenForArrivedOrder(arrived);
                    recordOrderHistory(arrived, principal.userId(), principal.email(), principal.role().name(),
                            prev, CampusOrderStatus.AT_PICKUP_POINT, "Arrived at campus pickup point",
                            note != null ? note : "Ready for student collection at " + arrived.getPickupPoint().getName());
                    notificationService.notifyOrderLifecycle(arrived, NotificationCategory.COLLECTION_READY,
                            "BATCH:" + batch.getBatchReference() + ":ARRIVED", note);
                }
                case CANCELLED -> {
                    order.setDeliveryBatch(null);
                    orderRepository.save(order);
                    recordOrderHistory(order, principal.userId(), principal.email(), principal.role().name(),
                            prev, prev, "Batch cancelled",
                            note != null ? note : "Batch " + batch.getBatchReference() + " cancelled; order awaits reassignment");
                }
                case COMPLETED, PLANNED -> {
                    // All orders already DELIVERED for COMPLETED; no automatic order mutation needed
                }
            }
        }
    }

    private void recordBatchHistory(
            CampusDeliveryBatch batch,
            WolfyPrincipal principal,
            CampusDeliveryBatchStatus prev,
            CampusDeliveryBatchStatus next,
            String note) {
        CampusBatchStatusHistory h = new CampusBatchStatusHistory();
        h.setBatch(batch);
        h.setActorUserId(principal.userId());
        h.setActorEmail(principal.email());
        h.setActorRole(principal.role().name());
        h.setPreviousStatus(prev);
        h.setNewStatus(next);
        h.setOperationalNote(note != null && !note.isBlank() ? note.trim() : null);
        batchHistoryRepository.save(h);
    }

    private boolean operatesOnDate(CampusDeliverySlot slot, LocalDate date) {
        if (slot.getEffectiveStartDate() != null && date.isBefore(slot.getEffectiveStartDate())) {
            return false;
        }
        if (slot.getEffectiveEndDate() != null && date.isAfter(slot.getEffectiveEndDate())) {
            return false;
        }
        return parseOperatingDays(slot.getOperatingDays()).contains(date.getDayOfWeek());
    }

    private CampusPickupPoint resolveSlotPickup(CampusDeliverySlot slot, CampusPickupPoint fallback) {
        CampusPickupPoint configured = slot.getDefaultPickupPoint();
        if (configured != null && configured.isActive()) {
            return configured;
        }
        return fallback;
    }

    private CampusSlotException findMatchingException(
            List<CampusSlotException> exceptions, UUID slotId, LocalDate date) {
        for (CampusSlotException ex : exceptions) {
            if (!ex.getExceptionDate().equals(date)) continue;
            if (ex.getSlot() == null || ex.getSlot().getId().equals(slotId)) {
                return ex;
            }
        }
        return null;
    }

    private SlotOccurrenceView toOccurrenceView(
            CampusSlotOccurrence occ, Instant now, Long activeOrderCount) {
        boolean openForOrdering = occ.getStatus() == SlotOccurrenceStatus.OPEN
                && !occ.getSlot().isPaused()
                && occ.getSlot().isActive()
                && !now.isAfter(occ.getCutoffAt());
        return new SlotOccurrenceView(
                occ.getId(),
                occ.getCollege().getId(),
                occ.getSlot().getId(),
                occ.getSlotCodeSnapshot(),
                occ.getSlotNameSnapshot(),
                occ.getSlotType(),
                occ.getDeliveryDate(),
                occ.getStartTime(),
                occ.getEndTime(),
                occ.getTimezone(),
                occ.getCutoffAt(),
                occ.getStatus(),
                openForOrdering,
                occ.getClosureReason(),
                occ.getPickupPoint().getId(),
                occ.getPickupPoint().getName(),
                occ.getPickupPoint().getLandmarkDetails(),
                activeOrderCount
        );
    }

    private CampusDeliveryBatchSummaryView toBatchSummaryView(CampusDeliveryBatch batch) {
        List<CampusOrder> orders = orderRepository.findAllByDeliveryBatchIdOrderByCreatedAtAsc(batch.getId());
        int totalItems = orders.stream()
                .flatMap(o -> o.getItems().stream())
                .mapToInt(i -> i.getQuantity())
                .sum();
        BigDecimal totalPayable = orders.stream()
                .map(CampusOrder::getTotalPayableInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Integer> itemTotals = orders.stream()
                .flatMap(o -> o.getItems().stream())
                .collect(Collectors.toMap(
                        i -> i.getItemName(),
                        i -> i.getQuantity(),
                        Integer::sum));
        String itemSummary = itemTotals.isEmpty()
                ? "No orders assigned"
                : itemTotals.entrySet().stream()
                        .map(e -> e.getValue() + "× " + e.getKey())
                        .collect(Collectors.joining(", "));
        if (itemSummary.length() > 240) {
            itemSummary = itemSummary.substring(0, 237) + "...";
        }

        return new CampusDeliveryBatchSummaryView(
                batch.getId(),
                batch.getBatchReference(),
                batch.getCollege().getId(),
                batch.getOccurrence().getId(),
                batch.getSlot().getId(),
                batch.getSlot().getSlotName(),
                batch.getSlot().getSlotType(),
                batch.getDeliveryDate(),
                batch.getWindowStart(),
                batch.getWindowEnd(),
                batch.getPickupPoint().getId(),
                batch.getPickupPoint().getName(),
                batch.getVendorId(),
                batch.getVendorName(),
                batch.getStatus(),
                batch.getStatus().allowedNextStatuses(),
                batch.getOperationalNotes(),
                orders.size(),
                totalItems,
                totalPayable,
                itemSummary,
                batch.getCreatedAt(),
                batch.getUpdatedAt()
        );
    }

    private SlotExceptionView toExceptionView(CampusSlotException ex) {
        return new SlotExceptionView(
                ex.getId(),
                ex.getCollege().getId(),
                ex.getSlot() != null ? ex.getSlot().getId() : null,
                ex.getSlot() != null ? ex.getSlot().getSlotName() : "All College Slots",
                ex.getExceptionDate(),
                ex.getExceptionType(),
                ex.getReason(),
                ex.getCreatedAt()
        );
    }

    private String friendlyBatchStageLabel(CampusDeliveryBatchStatus status) {
        return switch (status) {
            case PLANNED -> "Scheduled batch planned";
            case PREPARING -> "Preparing / being coordinated";
            case READY_FOR_DISPATCH -> "Packed & ready for dispatch";
            case DISPATCHED -> "Dispatched toward campus";
            case ARRIVED_AT_CAMPUS -> "Arrived at campus pickup point";
            case COMPLETED -> "Batch handover completed";
            case CANCELLED -> "Batch cancelled";
        };
    }

    private CampusOrder requireStudentOwnedOrder(UUID studentId, UUID orderId) {
        CampusOrder order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Campus order was not found"));
        if (!order.getStudent().getId().equals(studentId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Students can only view their own orders");
        }
        return order;
    }

    private User loadUserWithCollege(UUID userId) {
        return userRepository.findWithCollegeById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User account not found"));
    }

    private College requireCollege(User user) {
        if (user.getCollege() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_NOT_ASSIGNED",
                    "No college is associated with your account");
        }
        return user.getCollege();
    }

    private College requireAdminCollege(WolfyPrincipal principal) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_COLLEGE_ASSIGNED",
                    "No college is assigned to this administrator account");
        }
        return collegeRepository.findById(principal.collegeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "Assigned college not found"));
    }
}

package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CampusPoolDtos.BatchStageSummary;
import com.wolfy.backend.api.dto.CampusPoolDtos.CategoryDemandCount;
import com.wolfy.backend.api.dto.CampusPoolDtos.CollegeActivityRow;
import com.wolfy.backend.api.dto.CampusPoolDtos.CollegePoolAnalyticsResponse;
import com.wolfy.backend.api.dto.CampusPoolDtos.DailyDemandTrendPoint;
import com.wolfy.backend.api.dto.CampusPoolDtos.FlexibleOffSlotPoolView;
import com.wolfy.backend.api.dto.CampusPoolDtos.PlatformPoolAnalyticsResponse;
import com.wolfy.backend.api.dto.CampusPoolDtos.ScheduledSlotPoolView;
import com.wolfy.backend.api.dto.CampusPoolDtos.SlotAnalyticsRow;
import com.wolfy.backend.api.dto.CampusPoolDtos.StudentCampusPoolResponse;
import com.wolfy.backend.domain.CampusDeliveryBatch;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderItem;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusSlotInterest;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.PlatformOrderingConfig;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CampusDeliveryBatchRepository;
import com.wolfy.backend.repository.CampusDeliverySlotRepository;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CampusSlotInterestRepository;
import com.wolfy.backend.repository.CampusSlotOccurrenceRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phase 6 Campus Pool, Student Demand Collection & Analytics service.
 * Strictly separates confirmed active orders (excluding CANCELLED) from planning interest submissions,
 * guarantees scheduled campus slots remain open regardless of participation, and isolates flexible off-slot demand.
 */
@Service
public class CampusPoolService {

    private static final EnumSet<CampusDeliveryBatchStatus> ACTIVE_BATCH_STATUSES = EnumSet.of(
            CampusDeliveryBatchStatus.PLANNED,
            CampusDeliveryBatchStatus.PREPARING,
            CampusDeliveryBatchStatus.READY_FOR_DISPATCH,
            CampusDeliveryBatchStatus.DISPATCHED,
            CampusDeliveryBatchStatus.ARRIVED_AT_CAMPUS);

    private final CollegeRepository collegeRepository;
    private final UserRepository userRepository;
    private final CampusDeliverySlotRepository slotRepository;
    private final CampusSlotOccurrenceRepository occurrenceRepository;
    private final CampusSlotInterestRepository interestRepository;
    private final CampusOrderRepository orderRepository;
    private final CampusDeliveryBatchRepository batchRepository;
    private final OccurrencePersistenceHelper persistenceHelper;
    private final CampusDeliveryOperationsService operationsService;
    private final Clock clock;

    public CampusPoolService(
            CollegeRepository collegeRepository,
            UserRepository userRepository,
            CampusDeliverySlotRepository slotRepository,
            CampusSlotOccurrenceRepository occurrenceRepository,
            CampusSlotInterestRepository interestRepository,
            CampusOrderRepository orderRepository,
            CampusDeliveryBatchRepository batchRepository,
            OccurrencePersistenceHelper persistenceHelper,
            CampusDeliveryOperationsService operationsService,
            Clock clock) {
        this.collegeRepository = collegeRepository;
        this.userRepository = userRepository;
        this.slotRepository = slotRepository;
        this.occurrenceRepository = occurrenceRepository;
        this.interestRepository = interestRepository;
        this.orderRepository = orderRepository;
        this.batchRepository = batchRepository;
        this.persistenceHelper = persistenceHelper;
        this.operationsService = operationsService;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Student Campus Pool (Privacy-Safe Aggregated View)
    // -------------------------------------------------------------------------

    @Transactional
    public StudentCampusPoolResponse getStudentCampusPool(
            WolfyPrincipal principal, LocalDate requestedDate, UUID optionalSlotId) {
        User student = userRepository.findWithCollegeById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Student account not found"));
        if (student.getCollege() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_NOT_ASSIGNED", "No college assigned to student");
        }
        College college = student.getCollege();
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        operationsService.generateUpcomingOccurrences(college, 7);

        ZoneId zoneId = operationsService.resolveCollegeZone(college);
        LocalDate targetDate = requestedDate != null ? requestedDate : LocalDate.now(clock.withZone(zoneId));
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        List<CampusDeliverySlot> slots = slotRepository
                .findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(college.getId());
        List<CampusSlotOccurrence> occurrences = occurrenceRepository
                .findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(
                        college.getId(), targetDate, targetDate);
        Map<UUID, CampusSlotOccurrence> occBySlotId = new HashMap<>();
        for (CampusSlotOccurrence occ : occurrences) {
            occBySlotId.put(occ.getSlot().getId(), occ);
        }

        List<CampusOrder> dayOrders = orderRepository
                .findAllByCollegeIdAndTargetDeliveryDate(college.getId(), targetDate)
                .stream()
                .filter(o -> o.getStatus() != CampusOrderStatus.CANCELLED)
                .toList();
        List<CampusSlotInterest> dayInterests = interestRepository
                .findAllByCollegeIdAndTargetDateOrderByCreatedAtDesc(college.getId(), targetDate);
        List<CampusDeliveryBatch> dayBatches = batchRepository
                .findAllByCollegeIdAndDeliveryDateOrderByWindowStartAscCreatedAtDesc(college.getId(), targetDate);

        Instant now = Instant.now(clock);
        List<ScheduledSlotPoolView> scheduledViews = new ArrayList<>();
        FlexibleOffSlotPoolView offSlotView = null;

        for (CampusDeliverySlot slot : slots) {
            if (optionalSlotId != null && !slot.getId().equals(optionalSlotId)) {
                continue;
            }
            CampusSlotOccurrence occ = occBySlotId.get(slot.getId());
            List<CampusOrder> slotOrders = dayOrders.stream()
                    .filter(o -> o.getSlot().getId().equals(slot.getId()))
                    .toList();
            List<CampusSlotInterest> slotInterests = dayInterests.stream()
                    .filter(i -> i.getSlot().getId().equals(slot.getId()))
                    .toList();

            CampusSlotInterest myInterest = slotInterests.stream()
                    .filter(i -> i.getStudent().getId().equals(student.getId()))
                    .findFirst()
                    .orElse(null);

            if (slot.getSlotType() == CampusSlotType.SCHEDULED_SLOT) {
                BigDecimal slotOrderValue = slotOrders.stream()
                        .map(CampusOrder::getItemSubtotalInr)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

                boolean openForOrdering = occ != null
                        && occ.getStatus() == SlotOccurrenceStatus.OPEN
                        && !slot.isPaused()
                        && slot.isActive()
                        && !now.isAfter(occ.getCutoffAt());

                List<BatchStageSummary> batchStages = dayBatches.stream()
                        .filter(b -> b.getSlot().getId().equals(slot.getId()))
                        .map(b -> new BatchStageSummary(
                                b.getBatchReference(),
                                b.getStatus(),
                                (int) slotOrders.stream()
                                        .filter(o -> o.getDeliveryBatch() != null
                                                && o.getDeliveryBatch().getId().equals(b.getId()))
                                        .count()))
                        .toList();

                boolean studentHasOrder = slotOrders.stream()
                        .anyMatch(o -> o.getStudent().getId().equals(student.getId()));

                scheduledViews.add(new ScheduledSlotPoolView(
                        slot.getId(),
                        occ != null ? occ.getId() : null,
                        slot.getSlotCode(),
                        slot.getSlotName(),
                        targetDate,
                        slot.getStartTime(),
                        slot.getEndTime(),
                        occ != null ? occ.getCutoffAt() : null,
                        occ != null ? occ.getStatus() : SlotOccurrenceStatus.OPEN,
                        openForOrdering,
                        occ != null ? occ.getClosureReason() : null,
                        occ != null ? occ.getPickupPoint().getId() : null,
                        occ != null ? occ.getPickupPoint().getName() : college.getDeliveryPoint(),
                        occ != null ? occ.getPickupPoint().getLandmarkDetails() : null,
                        slotOrders.size(),
                        slotInterests.size(),
                        slotOrderValue,
                        aggregateCategories(slotOrders, slotInterests),
                        batchStages,
                        true,
                        "No minimum student count or minimum order value required. Scheduled campus slots run regardless of participation.",
                        studentHasOrder,
                        myInterest != null ? myInterest.getId() : null,
                        myInterest != null ? myInterest.getPreferredCategory() : null,
                        myInterest != null ? myInterest.getNote() : null
                ));
            } else if (offSlotView == null) {
                offSlotView = buildFlexibleOffSlotView(
                        college, slot, occ, slotOrders, slotInterests, config, targetDate, now, myInterest);
            }
        }

        if (offSlotView == null && optionalSlotId == null) {
            CampusDeliverySlot offSlot = slots.stream()
                    .filter(s -> s.getSlotType() == CampusSlotType.FLEXIBLE_OFF_SLOT)
                    .findFirst()
                    .orElse(null);
            if (offSlot != null) {
                CampusSlotOccurrence occ = occBySlotId.get(offSlot.getId());
                List<CampusOrder> slotOrders = dayOrders.stream()
                        .filter(o -> o.getOrderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT)
                        .toList();
                List<CampusSlotInterest> slotInterests = dayInterests.stream()
                        .filter(i -> i.getSlot().getId().equals(offSlot.getId()))
                        .toList();
                CampusSlotInterest myInterest = slotInterests.stream()
                        .filter(i -> i.getStudent().getId().equals(student.getId()))
                        .findFirst()
                        .orElse(null);
                offSlotView = buildFlexibleOffSlotView(
                        college, offSlot, occ, slotOrders, slotInterests, config, targetDate, now, myInterest);
            }
        }

        return new StudentCampusPoolResponse(
                college.getId(),
                college.getName(),
                college.getCampusCode(),
                zoneId.getId(),
                targetDate,
                college.getOnboardingStatus(),
                college.getServiceabilityStatus(),
                scheduledViews,
                offSlotView,
                aggregateCategories(dayOrders, dayInterests)
        );
    }

    @Transactional
    public void withdrawSlotInterest(WolfyPrincipal principal, UUID interestId) {
        CampusSlotInterest interest = interestRepository.findById(interestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEREST_NOT_FOUND",
                        "Planning interest entry was not found"));
        if (!interest.getStudent().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Students can only update or withdraw their own planning interests");
        }
        interestRepository.delete(interest);
    }

    // -------------------------------------------------------------------------
    // College Admin Campus Pool & Demand Analytics (Strictly College-Scoped)
    // -------------------------------------------------------------------------

    @Transactional
    public CollegePoolAnalyticsResponse getCollegePoolAnalytics(
            WolfyPrincipal principal, UUID targetCollegeId, LocalDate requestedDate) {
        if (principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_COLLEGE_ASSIGNED",
                    "No college is assigned to this administrator account");
        }
        if (targetCollegeId != null && !principal.collegeId().equals(targetCollegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only view analytics for their assigned college");
        }
        UUID collegeId = principal.collegeId();
        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
        persistenceHelper.ensureCollegeDefaultsCommitted(collegeId);

        ZoneId zoneId = operationsService.resolveCollegeZone(college);
        LocalDate selectedDate = requestedDate != null ? requestedDate : LocalDate.now(clock.withZone(zoneId));
        LocalDate weekStart = selectedDate.minusDays(6);
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        List<CampusDeliverySlot> slots = slotRepository
                .findAllByCollegeIdOrderBySlotTypeAscStartTimeAsc(collegeId);
        List<CampusOrder> weekOrders = orderRepository
                .findAllByCollegeIdAndTargetDeliveryDateBetween(collegeId, weekStart, selectedDate)
                .stream()
                .filter(o -> o.getStatus() != CampusOrderStatus.CANCELLED)
                .toList();
        List<CampusSlotInterest> weekInterests = interestRepository
                .findAllByCollegeIdAndTargetDateBetween(collegeId, weekStart, selectedDate);

        List<CampusOrder> dayOrders = weekOrders.stream()
                .filter(o -> o.getTargetDeliveryDate().equals(selectedDate))
                .toList();
        List<CampusSlotInterest> dayInterests = weekInterests.stream()
                .filter(i -> i.getTargetDate().equals(selectedDate))
                .toList();

        BigDecimal dayValue = sumSubtotal(dayOrders);
        BigDecimal weekValue = sumSubtotal(weekOrders);

        long activeBatches = batchRepository.countByCollegeIdAndStatusIn(collegeId, ACTIVE_BATCH_STATUSES);
        long completedBatches = batchRepository.countByCollegeIdAndStatusIn(
                collegeId, EnumSet.of(CampusDeliveryBatchStatus.COMPLETED));

        CampusDeliverySlot offSlot = slots.stream()
                .filter(s -> s.getSlotType() == CampusSlotType.FLEXIBLE_OFF_SLOT)
                .findFirst()
                .orElse(null);
        FlexibleOffSlotPoolView offSlotPool = offSlot == null ? null : buildFlexibleOffSlotView(
                college,
                offSlot,
                occurrenceRepository.findByCollegeIdAndSlotIdAndDeliveryDate(collegeId, offSlot.getId(), selectedDate)
                        .orElse(null),
                dayOrders.stream().filter(o -> o.getOrderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT).toList(),
                dayInterests.stream().filter(i -> i.getSlot().getId().equals(offSlot.getId())).toList(),
                config,
                selectedDate,
                Instant.now(clock),
                null);

        List<SlotAnalyticsRow> bySlot = slots.stream()
                .map(s -> {
                    List<CampusOrder> so = dayOrders.stream().filter(o -> o.getSlot().getId().equals(s.getId())).toList();
                    long si = dayInterests.stream().filter(i -> i.getSlot().getId().equals(s.getId())).count();
                    return new SlotAnalyticsRow(
                            s.getId(),
                            s.getSlotCode(),
                            s.getSlotName(),
                            s.getSlotType(),
                            s.getStartTime(),
                            s.getEndTime(),
                            so.size(),
                            si,
                            sumSubtotal(so));
                })
                .toList();

        List<DailyDemandTrendPoint> trend = buildDailyTrend(weekStart, selectedDate, weekOrders, weekInterests);

        return new CollegePoolAnalyticsResponse(
                college.getId(),
                college.getName(),
                selectedDate,
                dayOrders.size(),
                dayInterests.size(),
                dayValue,
                weekOrders.size(),
                weekInterests.size(),
                weekValue,
                activeBatches,
                completedBatches,
                offSlotPool,
                bySlot,
                aggregateCategories(weekOrders, weekInterests),
                trend
        );
    }

    // -------------------------------------------------------------------------
    // Platform Admin Aggregated Analytics (Platform-Wide Oversight)
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public PlatformPoolAnalyticsResponse getPlatformPoolAnalytics() {
        LocalDate today = LocalDate.now(clock.withZone(ZoneId.of("Asia/Kolkata")));
        LocalDate weekStart = today.minusDays(6);

        List<College> allColleges = collegeRepository.findAllByOrderByNameAsc();
        long verifiedCount = allColleges.stream()
                .filter(c -> c.getOnboardingStatus() == CollegeOnboardingStatus.VERIFIED)
                .count();
        long serviceableCount = allColleges.stream()
                .filter(c -> c.getServiceabilityStatus() == CollegeServiceabilityStatus.SERVICEABLE)
                .count();
        long activeSlotsCount = slotRepository.countByActiveTrueAndPausedFalse();

        List<CampusOrder> weekOrders = orderRepository
                .findAllByTargetDeliveryDateBetween(weekStart, today)
                .stream()
                .filter(o -> o.getStatus() != CampusOrderStatus.CANCELLED)
                .toList();
        List<CampusSlotInterest> weekInterests = interestRepository
                .findAllByTargetDateBetween(weekStart, today);

        BigDecimal totalOrderValue = sumSubtotal(weekOrders);
        BigDecimal totalOffSlotValue = sumSubtotal(
                weekOrders.stream().filter(o -> o.getOrderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT).toList());

        List<CollegeActivityRow> activityRows = allColleges.stream()
                .map(c -> {
                    List<CampusOrder> co = weekOrders.stream()
                            .filter(o -> o.getCollege().getId().equals(c.getId()))
                            .toList();
                    long ci = weekInterests.stream()
                            .filter(i -> i.getCollege().getId().equals(c.getId()))
                            .count();
                    long slotCount = slotRepository.findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(c.getId())
                            .stream()
                            .filter(s -> !s.isPaused())
                            .count();
                    BigDecimal coOffSlot = sumSubtotal(
                            co.stream().filter(o -> o.getOrderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT).toList());
                    long completedDeliveries = batchRepository.countByCollegeIdAndStatusIn(
                            c.getId(), EnumSet.of(CampusDeliveryBatchStatus.COMPLETED));
                    return new CollegeActivityRow(
                            c.getId(),
                            c.getName(),
                            c.getCampusCode(),
                            c.getOnboardingStatus(),
                            c.getServiceabilityStatus(),
                            slotCount,
                            co.size(),
                            ci,
                            sumSubtotal(co),
                            coOffSlot,
                            completedDeliveries);
                })
                .toList();

        return new PlatformPoolAnalyticsResponse(
                today,
                allColleges.size(),
                verifiedCount,
                serviceableCount,
                activeSlotsCount,
                weekOrders.size(),
                weekInterests.size(),
                totalOrderValue,
                totalOffSlotValue,
                aggregateCategories(weekOrders, weekInterests),
                buildDailyTrend(weekStart, today, weekOrders, weekInterests),
                activityRows
        );
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private FlexibleOffSlotPoolView buildFlexibleOffSlotView(
            College college,
            CampusDeliverySlot slot,
            CampusSlotOccurrence occ,
            List<CampusOrder> offSlotOrders,
            List<CampusSlotInterest> offSlotInterests,
            PlatformOrderingConfig config,
            LocalDate targetDate,
            Instant now,
            CampusSlotInterest myInterest) {
        BigDecimal combined = offSlotOrders.stream()
                .map(CampusOrder::getItemSubtotalInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal threshold = slot.getOffSlotThresholdInr() != null
                ? slot.getOffSlotThresholdInr()
                : config.getDefaultOffSlotDemandThresholdInr();
        BigDecimal remaining = threshold.subtract(combined).max(BigDecimal.ZERO);
        boolean met = combined.compareTo(threshold) >= 0;
        long participants = offSlotOrders.stream()
                .map(o -> o.getStudent().getId())
                .distinct()
                .count();
        boolean openForOrdering = occ != null
                && occ.getStatus() == SlotOccurrenceStatus.OPEN
                && !slot.isPaused()
                && slot.isActive()
                && !now.isAfter(occ.getCutoffAt());

        return new FlexibleOffSlotPoolView(
                slot.getId(),
                occ != null ? occ.getId() : null,
                slot.getSlotName(),
                targetDate,
                slot.getStartTime(),
                slot.getEndTime(),
                openForOrdering,
                occ != null ? occ.getPickupPoint().getName() : college.getDeliveryPoint(),
                offSlotOrders.size(),
                participants,
                offSlotInterests.size(),
                combined,
                threshold,
                remaining,
                met,
                slot.getBaseDeliveryFeeInr(),
                "Applies ONLY to eligible flexible off-slot delivery. Regular scheduled Lunch/Evening slots have zero thresholds. Reaching the illustrative ₹"
                        + threshold.stripTrailingZeros().toPlainString()
                        + " combined target informs demand review and does not guarantee external dispatch.",
                myInterest != null ? myInterest.getId() : null,
                myInterest != null ? myInterest.getPreferredCategory() : null
        );
    }

    private List<CategoryDemandCount> aggregateCategories(
            List<CampusOrder> orders, List<CampusSlotInterest> interests) {
        Map<String, long[]> counts = new LinkedHashMap<>();
        for (CampusOrder order : orders) {
            for (CampusOrderItem item : order.getItems()) {
                String cat = item.getCategory() != null && !item.getCategory().isBlank()
                        ? item.getCategory().trim()
                        : "Other";
                counts.computeIfAbsent(cat, k -> new long[2])[0] += item.getQuantity();
            }
        }
        for (CampusSlotInterest interest : interests) {
            if (interest.getPreferredCategory() != null && !interest.getPreferredCategory().isBlank()) {
                String cat = interest.getPreferredCategory().trim();
                counts.computeIfAbsent(cat, k -> new long[2])[1] += 1;
            }
        }
        return counts.entrySet().stream()
                .map(e -> new CategoryDemandCount(e.getKey(), e.getValue()[0], e.getValue()[1]))
                .sorted(Comparator.comparingLong(
                        (CategoryDemandCount c) -> c.confirmedOrderItemCount() + c.planningInterestCount()).reversed())
                .toList();
    }

    private List<DailyDemandTrendPoint> buildDailyTrend(
            LocalDate from,
            LocalDate to,
            List<CampusOrder> orders,
            List<CampusSlotInterest> interests) {
        List<DailyDemandTrendPoint> points = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            LocalDate day = d;
            List<CampusOrder> dayOrders = orders.stream()
                    .filter(o -> o.getTargetDeliveryDate().equals(day))
                    .toList();
            long dayInterests = interests.stream()
                    .filter(i -> i.getTargetDate().equals(day))
                    .count();
            BigDecimal total = sumSubtotal(dayOrders);
            BigDecimal scheduled = sumSubtotal(
                    dayOrders.stream().filter(o -> o.getOrderMode() == CampusSlotType.SCHEDULED_SLOT).toList());
            BigDecimal offSlot = sumSubtotal(
                    dayOrders.stream().filter(o -> o.getOrderMode() == CampusSlotType.FLEXIBLE_OFF_SLOT).toList());
            points.add(new DailyDemandTrendPoint(day, dayOrders.size(), dayInterests, total, scheduled, offSlot));
        }
        return points;
    }

    private BigDecimal sumSubtotal(List<CampusOrder> orders) {
        return orders.stream()
                .map(CampusOrder::getItemSubtotalInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}

package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusFoodItemSpec;
import com.wolfy.backend.api.dto.CampusOrderingDtos.CampusVendorMenuView;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuoteLineItemRequest;
import com.wolfy.backend.api.dto.CampusOrderingDtos.QuotedLineItemView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.AdminFlexibleOffSlotRequestView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.CollegeFlexibleOffSlotOverviewResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.CreateFlexibleBatchRequest;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleDeliveryBatchView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotDemandWindowSummary;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotHistoryView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotQuoteRequest;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotQuoteResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.FlexibleOffSlotRequestView;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.ReviewFlexibleOffSlotRequest;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.StudentFlexibleOffSlotWorkspaceResponse;
import com.wolfy.backend.api.dto.FlexibleOffSlotDtos.SubmitFlexibleOffSlotRequest;
import com.wolfy.backend.domain.CampusBatchStatusHistory;
import com.wolfy.backend.domain.CampusDeliveryBatch;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusPickupPoint;
import com.wolfy.backend.domain.CampusSlotException;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.FlexibleOffSlotRequest;
import com.wolfy.backend.domain.FlexibleOffSlotRequestItem;
import com.wolfy.backend.domain.FlexibleOffSlotRequestStatus;
import com.wolfy.backend.domain.FlexibleOffSlotStatusHistory;
import com.wolfy.backend.domain.PlatformOrderingConfig;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CampusBatchStatusHistoryRepository;
import com.wolfy.backend.repository.CampusDeliveryBatchRepository;
import com.wolfy.backend.repository.CampusDeliverySlotRepository;
import com.wolfy.backend.repository.CampusPickupPointRepository;
import com.wolfy.backend.repository.CampusSlotExceptionRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.FlexibleOffSlotRequestRepository;
import com.wolfy.backend.repository.FlexibleOffSlotStatusHistoryRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.provider.CampusFoodProviderAdapter;
import com.wolfy.backend.provider.CampusFoodProviderRegistry;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dedicated workflow service for Phase 8: Flexible Off-Slot Campus Delivery.
 * Strictly separated from recurring SCHEDULED_SLOT ordering and batches:
 * - Enforces one active request per student per demand window (active_dedup_key + pessimistic slot lock)
 * - Aggregates combined demand excluding REJECTED / CANCELLED / duplicate requests
 * - Illustrative ₹2,000 threshold acts as a demand review signal ONLY and NEVER auto-confirms fulfillment
 * - Separate FLEXIBLE_OFF_SLOT operational batches require explicit admin confirmation
 */
@Service
public class FlexibleOffSlotService {

    private static final EnumSet<FlexibleOffSlotRequestStatus> EXCLUDED_DEMAND_STATUSES = EnumSet.of(
            FlexibleOffSlotRequestStatus.REJECTED,
            FlexibleOffSlotRequestStatus.CANCELLED
    );

    private static final EnumSet<CampusDeliveryBatchStatus> ACTIVE_BATCH_STATUSES = EnumSet.of(
            CampusDeliveryBatchStatus.PLANNED,
            CampusDeliveryBatchStatus.PREPARING,
            CampusDeliveryBatchStatus.READY_FOR_DISPATCH,
            CampusDeliveryBatchStatus.DISPATCHED,
            CampusDeliveryBatchStatus.ARRIVED_AT_CAMPUS
    );

    private final UserRepository userRepository;
    private final CollegeRepository collegeRepository;
    private final CampusDeliverySlotRepository slotRepository;
    private final CampusPickupPointRepository pickupPointRepository;
    private final CampusSlotExceptionRepository exceptionRepository;
    private final CampusDeliveryBatchRepository batchRepository;
    private final CampusBatchStatusHistoryRepository batchHistoryRepository;
    private final FlexibleOffSlotRequestRepository requestRepository;
    private final FlexibleOffSlotStatusHistoryRepository historyRepository;
    private final CampusFoodProviderRegistry providerRegistry;
    private final OccurrencePersistenceHelper persistenceHelper;
    private final CampusDeliveryOperationsService operationsService;
    private final AuthAuditService auditService;
    private final Clock clock;

    public FlexibleOffSlotService(
            UserRepository userRepository,
            CollegeRepository collegeRepository,
            CampusDeliverySlotRepository slotRepository,
            CampusPickupPointRepository pickupPointRepository,
            CampusSlotExceptionRepository exceptionRepository,
            CampusDeliveryBatchRepository batchRepository,
            CampusBatchStatusHistoryRepository batchHistoryRepository,
            FlexibleOffSlotRequestRepository requestRepository,
            FlexibleOffSlotStatusHistoryRepository historyRepository,
            CampusFoodProviderRegistry providerRegistry,
            OccurrencePersistenceHelper persistenceHelper,
            CampusDeliveryOperationsService operationsService,
            AuthAuditService auditService,
            Clock clock) {
        this.userRepository = userRepository;
        this.collegeRepository = collegeRepository;
        this.slotRepository = slotRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.exceptionRepository = exceptionRepository;
        this.batchRepository = batchRepository;
        this.batchHistoryRepository = batchHistoryRepository;
        this.requestRepository = requestRepository;
        this.historyRepository = historyRepository;
        this.providerRegistry = providerRegistry;
        this.persistenceHelper = persistenceHelper;
        this.operationsService = operationsService;
        this.auditService = auditService;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Student Workspace, Server-Authoritative Quote & Submission
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public StudentFlexibleOffSlotWorkspaceResponse getStudentWorkspace(
            WolfyPrincipal principal, LocalDate requestedDate) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireCollege(student);
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        ZoneId zoneId = operationsService.resolveCollegeZone(college);
        LocalDate targetDate = requestedDate != null ? requestedDate : LocalDate.now(clock.withZone(zoneId));
        CampusDeliverySlot offSlot = resolveOffSlotForCollege(college, null);
        FlexibleOffSlotDemandWindowSummary summary = buildWindowSummary(college, offSlot, config, targetDate);

        List<FlexibleOffSlotRequestView> myRequests = requestRepository
                .findAllByStudentIdOrderByCreatedAtDesc(student.getId())
                .stream()
                .map(r -> toStudentRequestView(r))
                .toList();

        return new StudentFlexibleOffSlotWorkspaceResponse(summary, myRequests);
    }

    @Transactional(readOnly = true)
    public FlexibleOffSlotQuoteResponse quoteRequest(
            WolfyPrincipal principal, FlexibleOffSlotQuoteRequest request) {
        User student = loadStudentWithCollege(principal.userId());
        College college = requireCollege(student);
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        CampusDeliverySlot offSlot = resolveOffSlotForCollege(college, request.slotId());
        CampusPickupPoint pickupPoint = validatePickupPoint(college, request.pickupPointId());
        validateWindowAndDates(college, offSlot, request.requestedDeliveryDate(),
                request.requestedStartTime(), request.requestedEndTime());

        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());
        CatalogEvaluation catalogEval = evaluateCatalogItems(adapter, college, request.vendorId(), request.items());

        FeeBreakdown fees = computeFees(college, offSlot, config);
        BigDecimal totalEstimatedPayable = catalogEval.itemSubtotal()
                .add(fees.baseDeliveryFee())
                .add(fees.additionalOffSlotFee())
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        String windowKey = buildDemandWindowKey(request.requestedDeliveryDate(), offSlot);
        BigDecimal currentCombined = requestRepository.sumItemSubtotalByCollegeWindowExcludingStatuses(
                college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES);
        BigDecimal threshold = resolveThreshold(offSlot, config);
        String dedupKey = buildActiveDedupKey(student.getId(), college.getId(), windowKey);
        boolean duplicateExists = requestRepository.existsByActiveDedupKey(dedupKey);
        BigDecimal projectedCombined = duplicateExists
                ? currentCombined
                : currentCombined.add(catalogEval.itemSubtotal()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = threshold.subtract(projectedCombined).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        long studentsCount = requestRepository.countDistinctStudentsByCollegeWindowExcludingStatuses(
                college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES);

        return new FlexibleOffSlotQuoteResponse(
                catalogEval.unavailableItems().isEmpty() && !catalogEval.lines().isEmpty(),
                catalogEval.unavailableItems(),
                offSlot.getId(),
                offSlot.getSlotName(),
                pickupPoint.getId(),
                pickupPoint.getName(),
                request.requestedDeliveryDate(),
                request.requestedStartTime(),
                request.requestedEndTime(),
                windowKey,
                catalogEval.vendorMenu().vendor().id(),
                catalogEval.vendorMenu().vendor().name(),
                adapter.providerMode().name(),
                adapter.isMockProvider(),
                catalogEval.itemSubtotal(),
                fees.baseDeliveryFee(),
                fees.additionalOffSlotFee(),
                totalEstimatedPayable,
                currentCombined.setScale(2, RoundingMode.HALF_UP),
                projectedCombined,
                threshold,
                remaining,
                projectedCombined.compareTo(threshold) >= 0,
                studentsCount,
                duplicateExists,
                String.format(
                        "Includes ₹%s base delivery fee + ₹%s off-slot additional charge. Regular scheduled Lunch/Evening slots remain separate with zero demand thresholds.",
                        fees.baseDeliveryFee().toPlainString(),
                        fees.additionalOffSlotFee().toPlainString()),
                "Illustrative ₹" + threshold.stripTrailingZeros().toPlainString()
                        + " combined demand is a planning signal only. Reaching it does NOT guarantee delivery — authorized campus operations confirmation is always required.",
                catalogEval.lines()
        );
    }

    @Transactional
    public FlexibleOffSlotRequestView submitRequest(
            WolfyPrincipal principal, SubmitFlexibleOffSlotRequest request, String ipAddress) {
        if (!Boolean.TRUE.equals(request.userConfirmed())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFF_SLOT_CONFIRMATION_REQUIRED",
                    "Explicit user confirmation of off-slot fees and non-guarantee conditions is required");
        }

        User student = loadStudentWithCollege(principal.userId());
        College college = requireCollege(student);
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        CampusDeliverySlot unlockedSlot = resolveOffSlotForCollege(college, request.slotId());
        // Acquire pessimistic lock on the college's FLEXIBLE_OFF_SLOT configuration row so concurrent submissions
        // serialize demand totals and threshold transitions deterministically.
        CampusDeliverySlot offSlot = slotRepository.findByIdAndCollegeIdForUpdate(unlockedSlot.getId(), college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFF_SLOT_NOT_FOUND",
                        "Flexible off-slot configuration not found"));

        CampusPickupPoint pickupPoint = validatePickupPoint(college, request.pickupPointId());
        CampusSlotOccurrence occurrence = validateWindowAndDates(
                college, offSlot, request.requestedDeliveryDate(),
                request.requestedStartTime(), request.requestedEndTime());

        String windowKey = buildDemandWindowKey(request.requestedDeliveryDate(), offSlot);
        String dedupKey = buildActiveDedupKey(student.getId(), college.getId(), windowKey);
        if (requestRepository.existsByActiveDedupKey(dedupKey)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_OFF_SLOT_REQUEST",
                    "You already have an active flexible off-slot request for " + request.requestedDeliveryDate()
                            + ". Cancel your existing active request before submitting a new one.");
        }

        CampusFoodProviderAdapter adapter = providerRegistry.resolve(config.getActiveProvider());
        CatalogEvaluation catalogEval = evaluateCatalogItems(adapter, college, request.vendorId(), request.items());
        if (!catalogEval.unavailableItems().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNAVAILABLE_MENU_ITEMS",
                    "Out-of-stock items cannot be requested: " + String.join(", ", catalogEval.unavailableItems()));
        }

        FeeBreakdown fees = computeFees(college, offSlot, config);
        BigDecimal totalEstimatedPayable = catalogEval.itemSubtotal()
                .add(fees.baseDeliveryFee())
                .add(fees.additionalOffSlotFee())
                .max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal threshold = resolveThreshold(offSlot, config);

        FlexibleOffSlotRequest entity = new FlexibleOffSlotRequest();
        entity.setRequestNumber(generateRequestNumber());
        entity.setStudent(student);
        entity.setCollege(college);
        entity.setSlot(offSlot);
        entity.setPickupPoint(pickupPoint);
        entity.setOccurrence(occurrence);
        entity.setRequestedDeliveryDate(request.requestedDeliveryDate());
        entity.setRequestedStartTime(request.requestedStartTime());
        entity.setRequestedEndTime(request.requestedEndTime());
        entity.setDemandWindowKey(windowKey);
        entity.setVendorId(catalogEval.vendorMenu().vendor().id());
        entity.setVendorName(catalogEval.vendorMenu().vendor().name());
        entity.setProviderSource(adapter.providerMode().name());
        entity.setMockRequest(adapter.isMockProvider());
        entity.setStatus(FlexibleOffSlotRequestStatus.REQUESTED);
        entity.setItemSubtotalInr(catalogEval.itemSubtotal());
        entity.setBaseDeliveryFeeInr(fees.baseDeliveryFee());
        entity.setAdditionalOffSlotFeeInr(fees.additionalOffSlotFee());
        entity.setTotalEstimatedPayableInr(totalEstimatedPayable);
        entity.setIllustrativeThresholdInr(threshold);
        entity.setCombinedDemandAtSubmitInr(catalogEval.itemSubtotal());
        entity.setThresholdSignalReached(false);
        entity.setFulfillmentConfirmed(false);
        entity.setStudentNote(request.studentNote() != null && !request.studentNote().isBlank()
                ? request.studentNote().trim()
                : null);
        entity.setActiveDedupKey(dedupKey);

        for (QuotedLineItemView line : catalogEval.lines()) {
            FlexibleOffSlotRequestItem item = new FlexibleOffSlotRequestItem();
            item.setItemId(line.itemId());
            item.setItemName(line.itemName());
            item.setCategory(line.category());
            item.setVeg(line.veg());
            item.setQuantity(line.quantity());
            item.setUnitPriceInr(line.unitPriceInr());
            item.setLineTotalInr(line.lineTotalInr());
            entity.addItem(item);
        }

        FlexibleOffSlotRequest saved;
        try {
            saved = requestRepository.saveAndFlush(entity);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_OFF_SLOT_REQUEST",
                    "Duplicate concurrent flexible off-slot request rejected for this demand window");
        }

        recordHistory(saved, student.getId(), student.getEmail(), student.getRole().name(),
                null, FlexibleOffSlotRequestStatus.REQUESTED,
                "Flexible request submitted",
                "Requested window " + request.requestedStartTime() + "–" + request.requestedEndTime()
                        + " on " + request.requestedDeliveryDate());

        // Compute aggregated window demand after saving; move from REQUESTED -> GATHERING_DEMAND or ELIGIBLE_FOR_REVIEW.
        // Never auto-confirms fulfillment even when thresholdSignalReached is true.
        recomputeWindowDemandSignals(college, offSlot, windowKey, threshold, saved, student);

        auditService.record(student.getId(), "FLEXIBLE_OFF_SLOT_REQUEST_SUBMITTED", student.getEmail(), ipAddress,
                "Request=" + saved.getRequestNumber() + ", window=" + windowKey + ", subtotal=" + saved.getItemSubtotalInr());

        return toStudentRequestView(requestRepository.findWithDetailsById(saved.getId()).orElse(saved));
    }

    @Transactional
    public FlexibleOffSlotRequestView cancelMyRequest(
            WolfyPrincipal principal, UUID requestId, String ipAddress) {
        FlexibleOffSlotRequest req = requestRepository.findWithDetailsById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFF_SLOT_REQUEST_NOT_FOUND",
                        "Flexible off-slot request not found"));
        if (!req.getStudent().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Students can only cancel their own flexible off-slot requests");
        }
        if (!req.getStatus().isStudentCancellable()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REQUEST_NOT_CANCELLABLE",
                    "Requests in status " + req.getStatus() + " can no longer be cancelled by the student");
        }

        // Lock the off-slot row before changing demand contribution
        CampusDeliverySlot offSlot = slotRepository
                .findByIdAndCollegeIdForUpdate(req.getSlot().getId(), req.getCollege().getId())
                .orElse(req.getSlot());

        FlexibleOffSlotRequestStatus prev = req.getStatus();
        req.setStatus(FlexibleOffSlotRequestStatus.CANCELLED);
        req.setActiveDedupKey(null);
        req.setThresholdSignalReached(false);
        req.setDecisionReason("Cancelled by student");
        FlexibleOffSlotRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, principal.userId(), principal.email(), principal.role().name(),
                prev, FlexibleOffSlotRequestStatus.CANCELLED,
                "Request cancelled",
                "Cancelled by student prior to fulfillment confirmation");

        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();
        BigDecimal threshold = resolveThreshold(offSlot, config);
        recomputeWindowDemandSignals(saved.getCollege(), offSlot, saved.getDemandWindowKey(), threshold, null, saved.getStudent());

        auditService.record(principal.userId(), "FLEXIBLE_OFF_SLOT_REQUEST_CANCELLED", principal.email(), ipAddress,
                "Request=" + saved.getRequestNumber() + ", window=" + saved.getDemandWindowKey());

        return toStudentRequestView(requestRepository.findWithDetailsById(saved.getId()).orElse(saved));
    }

    // -------------------------------------------------------------------------
    // College Admin Flexible Off-Slot Operations & Separate Batches
    // -------------------------------------------------------------------------

    @Transactional
    public CollegeFlexibleOffSlotOverviewResponse getCollegeAdminOverview(
            WolfyPrincipal principal, UUID collegeId, LocalDate selectedDate) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();

        ZoneId zoneId = operationsService.resolveCollegeZone(college);
        LocalDate date = selectedDate != null ? selectedDate : LocalDate.now(clock.withZone(zoneId));
        CampusDeliverySlot offSlot = resolveOffSlotForCollege(college, null);
        FlexibleOffSlotDemandWindowSummary windowSummary = buildWindowSummary(college, offSlot, config, date);

        List<FlexibleOffSlotRequest> allRequests = requestRepository
                .findAllByCollegeIdOrderByRequestedDeliveryDateDescCreatedAtDesc(college.getId());

        long gatheringOrReview = allRequests.stream()
                .filter(r -> r.getStatus() == FlexibleOffSlotRequestStatus.REQUESTED
                        || r.getStatus() == FlexibleOffSlotRequestStatus.GATHERING_DEMAND
                        || r.getStatus() == FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW
                        || r.getStatus() == FlexibleOffSlotRequestStatus.AWAITING_FULFILLMENT_CONFIRMATION)
                .count();
        long confirmed = allRequests.stream()
                .filter(r -> r.getStatus() == FlexibleOffSlotRequestStatus.CONFIRMED
                        || r.getStatus() == FlexibleOffSlotRequestStatus.PREPARING
                        || r.getStatus() == FlexibleOffSlotRequestStatus.DISPATCHED
                        || r.getStatus() == FlexibleOffSlotRequestStatus.ARRIVED_AT_CAMPUS)
                .count();
        long completed = allRequests.stream()
                .filter(r -> r.getStatus() == FlexibleOffSlotRequestStatus.COMPLETED)
                .count();
        long rejectedOrCancelled = allRequests.stream()
                .filter(r -> r.getStatus() == FlexibleOffSlotRequestStatus.REJECTED
                        || r.getStatus() == FlexibleOffSlotRequestStatus.CANCELLED)
                .count();

        List<AdminFlexibleOffSlotRequestView> requestViews = allRequests.stream()
                .map(this::toAdminRequestView)
                .toList();

        List<FlexibleDeliveryBatchView> flexibleBatches = batchRepository
                .findAllByCollegeIdAndBatchModeOrderByDeliveryDateDescWindowStartAscCreatedAtDesc(
                        college.getId(), CampusSlotType.FLEXIBLE_OFF_SLOT)
                .stream()
                .map(this::toFlexibleBatchView)
                .toList();

        long activeBatchesCount = flexibleBatches.stream()
                .filter(b -> ACTIVE_BATCH_STATUSES.contains(b.status()))
                .count();

        return new CollegeFlexibleOffSlotOverviewResponse(
                college.getId(),
                college.getName(),
                date,
                windowSummary,
                gatheringOrReview,
                confirmed,
                activeBatchesCount,
                completed,
                rejectedOrCancelled,
                requestViews,
                flexibleBatches
        );
    }

    @Transactional
    public AdminFlexibleOffSlotRequestView reviewRequest(
            WolfyPrincipal principal,
            UUID collegeId,
            UUID requestId,
            ReviewFlexibleOffSlotRequest review,
            String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        FlexibleOffSlotRequest req = requestRepository.findWithDetailsById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFF_SLOT_REQUEST_NOT_FOUND",
                        "Flexible off-slot request not found"));
        if (!req.getCollege().getId().equals(college.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only review flexible requests belonging to their assigned college");
        }

        FlexibleOffSlotRequestStatus prev = req.getStatus();
        FlexibleOffSlotRequestStatus target = review.targetStatus();
        if (!prev.canAdminReviewTransitionTo(target)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OFF_SLOT_TRANSITION",
                    "Cannot transition flexible off-slot request from " + prev + " to " + target);
        }

        if (target == FlexibleOffSlotRequestStatus.REJECTED
                && (review.reason() == null || review.reason().isBlank())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REJECTION_REASON_REQUIRED",
                    "A reason is required when rejecting a flexible off-slot request");
        }

        CampusDeliverySlot offSlot = slotRepository
                .findByIdAndCollegeIdForUpdate(req.getSlot().getId(), college.getId())
                .orElse(req.getSlot());

        req.setStatus(target);
        if (review.reason() != null && !review.reason().isBlank()) {
            req.setDecisionReason(review.reason().trim());
        }

        String milestone;
        if (target == FlexibleOffSlotRequestStatus.CONFIRMED) {
            req.setFulfillmentConfirmed(true);
            req.setFulfillmentConfirmedBy(principal.userId());
            req.setFulfillmentConfirmedAt(Instant.now(clock));
            milestone = "Fulfillment confirmed by campus operations";
        } else if (target == FlexibleOffSlotRequestStatus.AWAITING_FULFILLMENT_CONFIRMATION) {
            milestone = "Queued for fulfillment confirmation";
        } else {
            req.setActiveDedupKey(null);
            req.setThresholdSignalReached(false);
            milestone = "Request rejected";
        }

        FlexibleOffSlotRequest saved = requestRepository.saveAndFlush(req);
        recordHistory(saved, principal.userId(), principal.email(), principal.role().name(),
                prev, target, milestone, saved.getDecisionReason());

        if (target == FlexibleOffSlotRequestStatus.REJECTED) {
            PlatformOrderingConfig config = persistenceHelper.loadOrCreatePlatformConfigCommitted();
            BigDecimal threshold = resolveThreshold(offSlot, config);
            recomputeWindowDemandSignals(college, offSlot, saved.getDemandWindowKey(), threshold, null, saved.getStudent());
        }

        auditService.record(principal.userId(), "FLEXIBLE_OFF_SLOT_REVIEW_" + target.name(),
                principal.email(), ipAddress,
                "College=" + college.getId() + ", request=" + saved.getRequestNumber());

        return toAdminRequestView(requestRepository.findWithDetailsById(saved.getId()).orElse(saved));
    }

    @Transactional
    public FlexibleDeliveryBatchView createFlexibleBatch(
            WolfyPrincipal principal,
            UUID collegeId,
            CreateFlexibleBatchRequest request,
            String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        persistenceHelper.ensureCollegeDefaultsCommitted(college.getId());
        CampusDeliverySlot offSlot = resolveOffSlotForCollege(college, null);

        List<FlexibleOffSlotRequest> requestsToBatch = new ArrayList<>();
        for (UUID reqId : request.requestIds()) {
            FlexibleOffSlotRequest flexReq = requestRepository.findWithDetailsById(reqId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFF_SLOT_REQUEST_NOT_FOUND",
                            "Flexible off-slot request " + reqId + " was not found"));
            if (!flexReq.getCollege().getId().equals(college.getId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Request " + flexReq.getRequestNumber() + " does not belong to your college");
            }
            if (flexReq.getStatus() != FlexibleOffSlotRequestStatus.CONFIRMED || !flexReq.isFulfillmentConfirmed()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "FULFILLMENT_CONFIRMATION_REQUIRED",
                        "Request " + flexReq.getRequestNumber()
                                + " must have explicit fulfillment confirmation before batching (status: "
                                + flexReq.getStatus() + ")");
            }
            if (!flexReq.getRequestedDeliveryDate().equals(request.deliveryDate())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "DELIVERY_DATE_MISMATCH",
                        "Request " + flexReq.getRequestNumber() + " targets a different delivery date");
            }
            if (flexReq.getDeliveryBatch() != null
                    && flexReq.getDeliveryBatch().getStatus() != CampusDeliveryBatchStatus.CANCELLED) {
                throw new ApiException(HttpStatus.CONFLICT, "REQUEST_ALREADY_BATCHED",
                        "Request " + flexReq.getRequestNumber() + " is already assigned to batch "
                                + flexReq.getDeliveryBatch().getBatchReference());
            }
            requestsToBatch.add(flexReq);
        }

        CampusPickupPoint pickupPoint = request.pickupPointId() != null
                ? validatePickupPoint(college, request.pickupPointId())
                : requestsToBatch.get(0).getPickupPoint();

        for (FlexibleOffSlotRequest flexReq : requestsToBatch) {
            if (!flexReq.getPickupPoint().getId().equals(pickupPoint.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "PICKUP_POINT_MISMATCH",
                        "Request " + flexReq.getRequestNumber() + " uses a different campus pickup point");
            }
        }

        CampusSlotOccurrence occurrence = validateWindowAndDates(
                college, offSlot, request.deliveryDate(),
                requestsToBatch.get(0).getRequestedStartTime(),
                requestsToBatch.get(0).getRequestedEndTime());

        LocalTime earliestStart = requestsToBatch.stream()
                .map(FlexibleOffSlotRequest::getRequestedStartTime)
                .min(LocalTime::compareTo)
                .orElse(offSlot.getStartTime());
        LocalTime latestEnd = requestsToBatch.stream()
                .map(FlexibleOffSlotRequest::getRequestedEndTime)
                .max(LocalTime::compareTo)
                .orElse(offSlot.getEndTime());

        CampusDeliveryBatch batch = new CampusDeliveryBatch();
        batch.setBatchReference("FLX-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        batch.setCollege(college);
        batch.setOccurrence(occurrence);
        batch.setSlot(offSlot);
        batch.setPickupPoint(pickupPoint);
        batch.setDeliveryDate(request.deliveryDate());
        batch.setWindowStart(earliestStart);
        batch.setWindowEnd(latestEnd);
        batch.setVendorId(request.vendorId() != null && !request.vendorId().isBlank()
                ? request.vendorId().trim()
                : requestsToBatch.get(0).getVendorId());
        batch.setVendorName(request.vendorName() != null && !request.vendorName().isBlank()
                ? request.vendorName().trim()
                : requestsToBatch.get(0).getVendorName());
        batch.setBatchMode(CampusSlotType.FLEXIBLE_OFF_SLOT);
        batch.setStatus(CampusDeliveryBatchStatus.PLANNED);
        batch.setOperationalNotes(request.operationalNotes() != null && !request.operationalNotes().isBlank()
                ? request.operationalNotes().trim()
                : "Separate flexible off-slot coordination batch");
        batch.setCreatedBy(principal.userId());

        CampusDeliveryBatch savedBatch = batchRepository.saveAndFlush(batch);

        CampusBatchStatusHistory batchHistory = new CampusBatchStatusHistory();
        batchHistory.setBatch(savedBatch);
        batchHistory.setActorUserId(principal.userId());
        batchHistory.setActorEmail(principal.email());
        batchHistory.setActorRole(principal.role().name());
        batchHistory.setPreviousStatus(null);
        batchHistory.setNewStatus(CampusDeliveryBatchStatus.PLANNED);
        batchHistory.setOperationalNote(savedBatch.getOperationalNotes());
        batchHistoryRepository.save(batchHistory);

        for (FlexibleOffSlotRequest flexReq : requestsToBatch) {
            FlexibleOffSlotRequestStatus prev = flexReq.getStatus();
            flexReq.setDeliveryBatch(savedBatch);
            flexReq.setStatus(FlexibleOffSlotRequestStatus.PREPARING);
            requestRepository.saveAndFlush(flexReq);
            recordHistory(flexReq, principal.userId(), principal.email(), principal.role().name(),
                    prev, FlexibleOffSlotRequestStatus.PREPARING,
                    "Assigned to flexible batch & preparing",
                    "Assigned to flexible batch " + savedBatch.getBatchReference());
        }

        auditService.record(principal.userId(), "FLEXIBLE_OFF_SLOT_BATCH_CREATED", principal.email(), ipAddress,
                "College=" + college.getId() + ", batch=" + savedBatch.getBatchReference()
                        + ", count=" + requestsToBatch.size());

        return toFlexibleBatchView(savedBatch);
    }

    @Transactional
    public FlexibleDeliveryBatchView updateFlexibleBatchStatus(
            WolfyPrincipal principal,
            UUID collegeId,
            UUID batchId,
            CampusDeliveryBatchStatus nextStatus,
            String note,
            String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        CampusDeliveryBatch batch = batchRepository.findWithDetailsByIdAndCollegeId(batchId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Flexible delivery batch does not belong to your assigned college"));
        if (batch.getBatchMode() != CampusSlotType.FLEXIBLE_OFF_SLOT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_MODE_MISMATCH",
                    "Use scheduled delivery operations endpoints for SCHEDULED_SLOT batches");
        }

        CampusDeliveryBatchStatus prev = batch.getStatus();
        if (!prev.canTransitionTo(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BATCH_TRANSITION",
                    "Cannot transition flexible batch from " + prev + " to " + nextStatus);
        }

        List<FlexibleOffSlotRequest> linked = requestRepository.findAllByDeliveryBatchIdOrderByCreatedAtAsc(batch.getId());
        if (nextStatus == CampusDeliveryBatchStatus.COMPLETED) {
            boolean uncollected = linked.stream()
                    .anyMatch(r -> r.getStatus() != FlexibleOffSlotRequestStatus.COMPLETED
                            && r.getStatus() != FlexibleOffSlotRequestStatus.CANCELLED
                            && r.getStatus() != FlexibleOffSlotRequestStatus.REJECTED);
            if (uncollected) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNCOLLECTED_REQUESTS_REMAIN",
                        "All active flexible requests in this batch must be marked COMPLETED before closing the batch");
            }
        }

        batch.setStatus(nextStatus);
        if (note != null && !note.isBlank()) {
            batch.setOperationalNotes(note.trim());
        }
        CampusDeliveryBatch savedBatch = batchRepository.saveAndFlush(batch);

        CampusBatchStatusHistory bh = new CampusBatchStatusHistory();
        bh.setBatch(savedBatch);
        bh.setActorUserId(principal.userId());
        bh.setActorEmail(principal.email());
        bh.setActorRole(principal.role().name());
        bh.setPreviousStatus(prev);
        bh.setNewStatus(nextStatus);
        bh.setOperationalNote(note != null && !note.isBlank() ? note.trim() : null);
        batchHistoryRepository.save(bh);

        for (FlexibleOffSlotRequest r : linked) {
            if (r.getStatus().isTerminal()) continue;
            FlexibleOffSlotRequestStatus rPrev = r.getStatus();
            FlexibleOffSlotRequestStatus rNext = switch (nextStatus) {
                case PREPARING, READY_FOR_DISPATCH -> FlexibleOffSlotRequestStatus.PREPARING;
                case DISPATCHED -> FlexibleOffSlotRequestStatus.DISPATCHED;
                case ARRIVED_AT_CAMPUS -> FlexibleOffSlotRequestStatus.ARRIVED_AT_CAMPUS;
                case CANCELLED -> {
                    r.setActiveDedupKey(null);
                    yield FlexibleOffSlotRequestStatus.CANCELLED;
                }
                case PLANNED, COMPLETED -> rPrev;
            };
            if (rNext != rPrev) {
                r.setStatus(rNext);
                requestRepository.saveAndFlush(r);
                recordHistory(r, principal.userId(), principal.email(), principal.role().name(),
                        rPrev, rNext,
                        "Flexible batch " + nextStatus.name().toLowerCase().replace('_', ' '),
                        note != null && !note.isBlank() ? note.trim()
                                : "Batch " + savedBatch.getBatchReference() + " -> " + nextStatus);
            }
        }

        auditService.record(principal.userId(), "FLEXIBLE_OFF_SLOT_BATCH_STATUS_UPDATED", principal.email(), ipAddress,
                "Batch=" + savedBatch.getBatchReference() + ", " + prev + " -> " + nextStatus);

        return toFlexibleBatchView(savedBatch);
    }

    @Transactional
    public AdminFlexibleOffSlotRequestView markRequestCompleted(
            WolfyPrincipal principal, UUID collegeId, UUID requestId, String note, String ipAddress) {
        College college = enforceCollegeAdminScope(principal, collegeId);
        FlexibleOffSlotRequest req = requestRepository.findWithDetailsById(requestId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OFF_SLOT_REQUEST_NOT_FOUND",
                        "Flexible off-slot request not found"));
        if (!req.getCollege().getId().equals(college.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators can only complete requests belonging to their assigned college");
        }
        if (req.getStatus() != FlexibleOffSlotRequestStatus.ARRIVED_AT_CAMPUS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REQUEST_NOT_AT_CAMPUS",
                    "Flexible request must reach ARRIVED_AT_CAMPUS before individual completion");
        }

        FlexibleOffSlotRequestStatus prev = req.getStatus();
        req.setStatus(FlexibleOffSlotRequestStatus.COMPLETED);
        req.setActiveDedupKey(null);
        req.setCollectedAt(Instant.now(clock));
        req.setCollectedByAdminId(principal.userId());
        FlexibleOffSlotRequest saved = requestRepository.saveAndFlush(req);

        recordHistory(saved, principal.userId(), principal.email(), principal.role().name(),
                prev, FlexibleOffSlotRequestStatus.COMPLETED,
                "Collected / completed",
                note != null && !note.isBlank() ? note.trim() : "Collected by student at campus pickup point");

        auditService.record(principal.userId(), "FLEXIBLE_OFF_SLOT_REQUEST_COMPLETED", principal.email(), ipAddress,
                "Request=" + saved.getRequestNumber());

        return toAdminRequestView(saved);
    }

    // -------------------------------------------------------------------------
    // Internal Demand Aggregation, Pricing & Validation Helpers
    // -------------------------------------------------------------------------

    private void recomputeWindowDemandSignals(
            College college,
            CampusDeliverySlot offSlot,
            String windowKey,
            BigDecimal threshold,
            FlexibleOffSlotRequest newlySubmitted,
            User actor) {
        List<FlexibleOffSlotRequest> activeRequests = requestRepository
                .findAllByCollegeIdAndDemandWindowKeyAndStatusNotIn(
                        college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES);

        BigDecimal combinedDemand = activeRequests.stream()
                .map(FlexibleOffSlotRequest::getItemSubtotalInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        boolean signalReached = combinedDemand.compareTo(threshold) >= 0;

        for (FlexibleOffSlotRequest r : activeRequests) {
            FlexibleOffSlotRequestStatus prev = r.getStatus();
            r.setThresholdSignalReached(signalReached);

            if (newlySubmitted != null && r.getId().equals(newlySubmitted.getId())) {
                r.setCombinedDemandAtSubmitInr(combinedDemand);
                FlexibleOffSlotRequestStatus next = signalReached
                        ? FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW
                        : FlexibleOffSlotRequestStatus.GATHERING_DEMAND;
                r.setStatus(next);
                requestRepository.saveAndFlush(r);
                recordHistory(r, actor.getId(), actor.getEmail(), actor.getRole().name(),
                        prev, next,
                        signalReached ? "Eligible for operations review" : "Gathering flexible demand",
                        signalReached
                                ? "Illustrative ₹" + threshold.stripTrailingZeros().toPlainString()
                                        + " signal reached (₹" + combinedDemand + "); awaiting authorized confirmation."
                                : "Combined demand is ₹" + combinedDemand + " of ₹" + threshold
                                        + " illustrative threshold.");
            } else if (signalReached && prev == FlexibleOffSlotRequestStatus.GATHERING_DEMAND) {
                r.setStatus(FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW);
                requestRepository.saveAndFlush(r);
                recordHistory(r, null, "system@wolfy.local", "SYSTEM",
                        prev, FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW,
                        "Eligible for operations review",
                        "Window combined demand reached ₹" + combinedDemand + " — awaiting authorized confirmation");
            } else if (!signalReached && prev == FlexibleOffSlotRequestStatus.ELIGIBLE_FOR_REVIEW
                    && !r.isFulfillmentConfirmed()) {
                r.setStatus(FlexibleOffSlotRequestStatus.GATHERING_DEMAND);
                requestRepository.saveAndFlush(r);
                recordHistory(r, null, "system@wolfy.local", "SYSTEM",
                        prev, FlexibleOffSlotRequestStatus.GATHERING_DEMAND,
                        "Gathering flexible demand",
                        "Window demand changed to ₹" + combinedDemand + " (below ₹" + threshold + ")");
            } else {
                requestRepository.saveAndFlush(r);
            }
        }
    }

    private FlexibleOffSlotDemandWindowSummary buildWindowSummary(
            College college, CampusDeliverySlot offSlot, PlatformOrderingConfig config, LocalDate date) {
        String windowKey = buildDemandWindowKey(date, offSlot);
        BigDecimal combined = requestRepository.sumItemSubtotalByCollegeWindowExcludingStatuses(
                college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES).setScale(2, RoundingMode.HALF_UP);
        BigDecimal threshold = resolveThreshold(offSlot, config);
        BigDecimal remaining = threshold.subtract(combined).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        long activeCount = requestRepository.countByCollegeIdAndDemandWindowKeyAndStatusNotIn(
                college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES);
        long studentsCount = requestRepository.countDistinctStudentsByCollegeWindowExcludingStatuses(
                college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES);
        long confirmedCount = requestRepository
                .findAllByCollegeIdAndDemandWindowKeyAndStatusNotIn(college.getId(), windowKey, EXCLUDED_DEMAND_STATUSES)
                .stream()
                .filter(FlexibleOffSlotRequest::isFulfillmentConfirmed)
                .count();
        FeeBreakdown fees = computeFees(college, offSlot, config);

        return new FlexibleOffSlotDemandWindowSummary(
                date,
                windowKey,
                offSlot.getId(),
                offSlot.getSlotName(),
                offSlot.getStartTime(),
                offSlot.getEndTime(),
                combined,
                threshold,
                remaining,
                combined.compareTo(threshold) >= 0,
                activeCount,
                studentsCount,
                confirmedCount,
                fees.baseDeliveryFee(),
                fees.additionalOffSlotFee(),
                "Flexible off-slot delivery is separate from regular Lunch/Evening slots. Normal scheduled slots require zero minimum orders. Reaching ₹"
                        + threshold.stripTrailingZeros().toPlainString()
                        + " combined demand is only a review signal and never guarantees delivery without authorized confirmation."
        );
    }

    private FlexibleOffSlotRequestView toStudentRequestView(FlexibleOffSlotRequest r) {
        BigDecimal liveDemand = requestRepository.sumItemSubtotalByCollegeWindowExcludingStatuses(
                r.getCollege().getId(), r.getDemandWindowKey(), EXCLUDED_DEMAND_STATUSES)
                .setScale(2, RoundingMode.HALF_UP);
        long liveStudents = requestRepository.countDistinctStudentsByCollegeWindowExcludingStatuses(
                r.getCollege().getId(), r.getDemandWindowKey(), EXCLUDED_DEMAND_STATUSES);
        List<FlexibleOffSlotHistoryView> history = historyRepository
                .findAllByRequestIdOrderByCreatedAtAsc(r.getId())
                .stream()
                .map(FlexibleOffSlotHistoryView::from)
                .toList();
        return FlexibleOffSlotRequestView.from(r, liveDemand, liveStudents, history);
    }

    private AdminFlexibleOffSlotRequestView toAdminRequestView(FlexibleOffSlotRequest r) {
        int totalQty = r.getItems().stream().mapToInt(FlexibleOffSlotRequestItem::getQuantity).sum();
        return new AdminFlexibleOffSlotRequestView(
                r.getId(),
                r.getRequestNumber(),
                r.getStudent().getId(),
                r.getStudent().getDisplayName(),
                r.getStudent().getEmail(),
                r.getSlot().getId(),
                r.getSlot().getSlotName(),
                r.getPickupPoint().getId(),
                r.getPickupPoint().getName(),
                r.getDeliveryBatch() != null ? r.getDeliveryBatch().getId() : null,
                r.getDeliveryBatch() != null ? r.getDeliveryBatch().getBatchReference() : null,
                r.getRequestedDeliveryDate(),
                r.getRequestedStartTime(),
                r.getRequestedEndTime(),
                r.getDemandWindowKey(),
                r.getVendorId(),
                r.getVendorName(),
                r.getStatus(),
                r.isFulfillmentConfirmed(),
                r.getFulfillmentConfirmedAt(),
                r.getDecisionReason(),
                r.getItemSubtotalInr(),
                r.getBaseDeliveryFeeInr(),
                r.getAdditionalOffSlotFeeInr(),
                r.getTotalEstimatedPayableInr(),
                r.isThresholdSignalReached(),
                totalQty,
                r.getCreatedAt()
        );
    }

    private FlexibleDeliveryBatchView toFlexibleBatchView(CampusDeliveryBatch batch) {
        List<FlexibleOffSlotRequest> linked = requestRepository.findAllByDeliveryBatchIdOrderByCreatedAtAsc(batch.getId());
        BigDecimal totalValue = linked.stream()
                .map(FlexibleOffSlotRequest::getTotalEstimatedPayableInr)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        Map<String, Integer> itemTotals = linked.stream()
                .flatMap(r -> r.getItems().stream())
                .collect(Collectors.toMap(
                        FlexibleOffSlotRequestItem::getItemName,
                        FlexibleOffSlotRequestItem::getQuantity,
                        Integer::sum));
        String summary = itemTotals.isEmpty()
                ? "No flexible requests assigned"
                : itemTotals.entrySet().stream()
                        .map(e -> e.getValue() + "× " + e.getKey())
                        .collect(Collectors.joining(", "));
        if (summary.length() > 240) {
            summary = summary.substring(0, 237) + "...";
        }
        return new FlexibleDeliveryBatchView(
                batch.getId(),
                batch.getBatchReference(),
                batch.getCollege().getId(),
                batch.getBatchMode(),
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
                linked.size(),
                totalValue,
                summary,
                batch.getCreatedAt(),
                batch.getUpdatedAt()
        );
    }

    private record CatalogEvaluation(
            CampusVendorMenuView vendorMenu,
            List<QuotedLineItemView> lines,
            List<String> unavailableItems,
            BigDecimal itemSubtotal
    ) {
    }

    private CatalogEvaluation evaluateCatalogItems(
            CampusFoodProviderAdapter adapter,
            College college,
            String vendorId,
            List<QuoteLineItemRequest> items) {
        CampusVendorMenuView vendorMenu = adapter.getVendorMenu(college, vendorId);
        Map<String, QuoteLineItemRequest> consolidated = new LinkedHashMap<>();
        for (QuoteLineItemRequest item : items) {
            String key = item.itemId().trim();
            QuoteLineItemRequest prev = consolidated.get(key);
            consolidated.put(key, prev == null
                    ? new QuoteLineItemRequest(key, item.quantity())
                    : new QuoteLineItemRequest(key, prev.quantity() + item.quantity()));
        }

        List<QuotedLineItemView> lines = new ArrayList<>();
        List<String> unavailable = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        for (QuoteLineItemRequest lineReq : consolidated.values()) {
            CampusFoodItemSpec spec = adapter.findCatalogItem(college, vendorId, lineReq.itemId())
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MENU_ITEM",
                            "Menu item '" + lineReq.itemId() + "' was not found for this vendor"));
            BigDecimal lineTotal = spec.priceInr()
                    .multiply(BigDecimal.valueOf(lineReq.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            if (!spec.inStock()) {
                unavailable.add(spec.name());
            } else {
                subtotal = subtotal.add(lineTotal);
            }
            lines.add(new QuotedLineItemView(
                    spec.id(),
                    spec.name(),
                    spec.category(),
                    spec.veg(),
                    spec.inStock(),
                    lineReq.quantity(),
                    spec.priceInr(),
                    lineTotal
            ));
        }

        return new CatalogEvaluation(vendorMenu, lines, unavailable, subtotal.setScale(2, RoundingMode.HALF_UP));
    }

    private record FeeBreakdown(BigDecimal baseDeliveryFee, BigDecimal additionalOffSlotFee) {
    }

    private FeeBreakdown computeFees(
            College college, CampusDeliverySlot offSlot, PlatformOrderingConfig config) {
        BigDecimal scheduledBaseFee = slotRepository
                .findFirstByCollegeIdAndSlotTypeAndActiveTrueOrderByStartTimeAsc(
                        college.getId(), CampusSlotType.SCHEDULED_SLOT)
                .map(CampusDeliverySlot::getBaseDeliveryFeeInr)
                .orElse(config.getDefaultScheduledDeliveryFeeInr())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal offSlotTotalFee = offSlot.getBaseDeliveryFeeInr().setScale(2, RoundingMode.HALF_UP);
        BigDecimal extraSurcharge = offSlotTotalFee.subtract(scheduledBaseFee).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal basePart = offSlotTotalFee.subtract(extraSurcharge).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        return new FeeBreakdown(basePart, extraSurcharge);
    }

    private BigDecimal resolveThreshold(CampusDeliverySlot offSlot, PlatformOrderingConfig config) {
        BigDecimal raw = offSlot.getOffSlotThresholdInr() != null
                ? offSlot.getOffSlotThresholdInr()
                : config.getDefaultOffSlotDemandThresholdInr();
        return raw.setScale(2, RoundingMode.HALF_UP);
    }

    private CampusSlotOccurrence validateWindowAndDates(
            College college,
            CampusDeliverySlot offSlot,
            LocalDate deliveryDate,
            LocalTime requestedStart,
            LocalTime requestedEnd) {
        ZoneId zoneId = operationsService.resolveCollegeZone(college);
        LocalDate today = LocalDate.now(clock.withZone(zoneId));
        if (deliveryDate.isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PAST_DELIVERY_DATE",
                    "Flexible off-slot requests cannot target past dates");
        }
        if (!offSlot.isActive() || offSlot.isPaused()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFF_SLOT_INACTIVE",
                    "Flexible off-slot delivery is currently paused or inactive for your college");
        }
        if (!requestedEnd.isAfter(requestedStart)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIME_WINDOW",
                    "Requested delivery end time must be after start time");
        }
        if (requestedStart.isBefore(offSlot.getStartTime()) || requestedEnd.isAfter(offSlot.getEndTime())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OUTSIDE_OFF_SLOT_HOURS",
                    "Requested time must stay within your college's off-slot operating hours ("
                            + offSlot.getStartTime() + " – " + offSlot.getEndTime() + ")");
        }

        ZonedDateTime requestedZdt = ZonedDateTime.of(deliveryDate, requestedStart, zoneId);
        Instant cutoffForRequested = requestedZdt.minusMinutes(offSlot.getCutoffMinutesBefore()).toInstant();
        if (Instant.now(clock).isAfter(cutoffForRequested)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OFF_SLOT_CUTOFF_PASSED",
                    "Requested off-slot delivery window has already passed the cutoff ("
                            + offSlot.getCutoffMinutesBefore() + " min prior)");
        }

        List<CampusSlotException> exceptions = exceptionRepository
                .findAllByCollegeIdAndExceptionDate(college.getId(), deliveryDate);
        for (CampusSlotException ex : exceptions) {
            if (ex.getSlot() == null || ex.getSlot().getId().equals(offSlot.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "SLOT_HOLIDAY_CLOSED",
                        "Flexible delivery unavailable on " + deliveryDate + ": " + ex.getReason());
            }
        }

        CampusPickupPoint fallbackPickup = pickupPointRepository
                .findAllByCollegeIdAndActiveTrueOrderByDefaultPointDescNameAsc(college.getId())
                .stream()
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "NO_ACTIVE_PICKUP_POINT",
                        "No active campus pickup point configured"));

        CampusSlotOccurrence occurrence = persistenceHelper.findOrCreateOccurrence(
                college.getId(),
                offSlot.getId(),
                fallbackPickup.getId(),
                deliveryDate,
                zoneId,
                null);
        if (occurrence.getStatus() != SlotOccurrenceStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "OCCURRENCE_CLOSED",
                    "Off-slot ordering for " + deliveryDate + " was closed: " + occurrence.getClosureReason());
        }
        return occurrence;
    }

    private CampusDeliverySlot resolveOffSlotForCollege(College college, UUID requestedSlotId) {
        if (requestedSlotId != null) {
            CampusDeliverySlot explicit = slotRepository.findByIdAndCollegeId(requestedSlotId, college.getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                            "Selected delivery slot does not belong to your college"));
            if (explicit.getSlotType() != CampusSlotType.FLEXIBLE_OFF_SLOT) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SLOT_TYPE",
                        "Regular scheduled slots must use /api/v1/campus-ordering/orders, not the flexible off-slot workflow");
            }
            return explicit;
        }
        return slotRepository.findFirstByCollegeIdAndSlotTypeAndActiveTrueOrderByStartTimeAsc(
                        college.getId(), CampusSlotType.FLEXIBLE_OFF_SLOT)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "OFF_SLOT_NOT_CONFIGURED",
                        "No active flexible off-slot configuration exists for your college"));
    }

    private CampusPickupPoint validatePickupPoint(College college, UUID pickupPointId) {
        CampusPickupPoint pt = pickupPointRepository.findByIdAndCollegeId(pickupPointId, college.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                        "Selected pickup point does not belong to your college"));
        if (!pt.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PICKUP_POINT_INACTIVE",
                    "Selected campus pickup point is inactive");
        }
        return pt;
    }

    private String buildDemandWindowKey(LocalDate date, CampusDeliverySlot slot) {
        return date.toString() + "|" + slot.getSlotCode();
    }

    private String buildActiveDedupKey(UUID studentId, UUID collegeId, String windowKey) {
        return studentId + "|" + collegeId + "|" + windowKey;
    }

    private String generateRequestNumber() {
        return "FLX-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private void recordHistory(
            FlexibleOffSlotRequest request,
            UUID actorId,
            String actorEmail,
            String actorRole,
            FlexibleOffSlotRequestStatus prev,
            FlexibleOffSlotRequestStatus next,
            String label,
            String note) {
        FlexibleOffSlotStatusHistory h = new FlexibleOffSlotStatusHistory();
        h.setRequest(request);
        h.setActorUserId(actorId);
        h.setActorEmail(actorEmail);
        h.setActorRole(actorRole);
        h.setPreviousStatus(prev);
        h.setNewStatus(next);
        h.setMilestoneLabel(label);
        h.setNote(note);
        historyRepository.save(h);
    }

    private User loadStudentWithCollege(UUID userId) {
        return userRepository.findWithCollegeById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Student account not found"));
    }

    private College requireCollege(User user) {
        if (user.getCollege() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COLLEGE_NOT_ASSIGNED",
                    "No college is assigned to your student profile");
        }
        return user.getCollege();
    }

    private College enforceCollegeAdminScope(WolfyPrincipal principal, UUID targetCollegeId) {
        if (principal.role() != UserRole.COLLEGE_ADMIN || principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "COLLEGE_ADMIN_REQUIRED",
                    "College administrator role with an assigned college is required");
        }
        if (targetCollegeId != null && !principal.collegeId().equals(targetCollegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "College administrators cannot access another college's flexible off-slot operations");
        }
        return collegeRepository.findById(principal.collegeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "College not found"));
    }
}

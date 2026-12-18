
package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.NotificationAndQrDtos.AdminNotificationsOverviewResponse;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.CampusNotificationView;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.NotificationOutboxView;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.PublishCampusAnnouncementRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.StudentNotificationsPageResponse;
import com.wolfy.backend.domain.CampusNotification;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.NotificationOutboxEvent;
import com.wolfy.backend.domain.OutboxDeliveryStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CampusNotificationRepository;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.NotificationOutboxEventRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.TransactionalEmailProvider.EmailDispatchResult;
import com.wolfy.backend.service.TransactionalEmailProvider.EmailDispatchStatus;
import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CampusNotificationService {

    private static final Logger log =
            LoggerFactory.getLogger(CampusNotificationService.class);

    private static final EnumSet<OutboxDeliveryStatus> RETRYABLE =
            EnumSet.of(
                    OutboxDeliveryStatus.PENDING,
                    OutboxDeliveryStatus.FAILED
            );

    private static final EnumSet<OutboxDeliveryStatus> PROBLEM_STATUSES =
            EnumSet.of(
                    OutboxDeliveryStatus.FAILED,
                    OutboxDeliveryStatus.DEAD_LETTER
            );

    private final CampusNotificationRepository notificationRepository;
    private final CampusOrderRepository orderRepository;
    private final NotificationOutboxEventRepository outboxRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final UserRepository userRepository;
    private final CollegeRepository collegeRepository;
    private final TransactionalEmailProvider emailProvider;
    private final Clock clock;

    public CampusNotificationService(
            CampusNotificationRepository notificationRepository,
            CampusOrderRepository orderRepository,
            ApplicationEventPublisher eventPublisher,
            NotificationOutboxEventRepository outboxRepository,
            UserRepository userRepository,
            CollegeRepository collegeRepository,
            TransactionalEmailProvider emailProvider,
            Clock clock) {

        this.notificationRepository = notificationRepository;
        this.orderRepository = orderRepository;
        this.eventPublisher = eventPublisher;
        this.outboxRepository = outboxRepository;
        this.userRepository = userRepository;
        this.collegeRepository = collegeRepository;
        this.emailProvider = emailProvider;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Order & Schedule Notification Publishers
    // -------------------------------------------------------------------------

    /**
     * Publish an order notification request inside the caller's transaction.
     * Processing takes place only after the transaction commits.
     */
    public void notifyOrderLifecycle(
            CampusOrder order,
            NotificationCategory category,
            String dedupSuffix,
            String customNote) {

        if (order == null || order.getId() == null || category == null) {
            return;
        }

        eventPublisher.publishEvent(
                new CampusOrderLifecycleNotificationEvent(
                        order.getId(),
                        category,
                        dedupSuffix,
                        customNote
                )
        );
    }

    /**
     * Reload the committed order and create the notification
     * inside a separate transaction.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void processOrderLifecycleNotification(
            CampusOrderLifecycleNotificationEvent event) {

        if (event == null
                || event.orderId() == null
                || event.category() == null) {
            return;
        }

        CampusOrder order = orderRepository
                .findWithDetailsById(event.orderId())
                .orElse(null);

        if (order == null) {
            log.error(
                    "Cannot create order notification: committed campus order {} was not found",
                    event.orderId()
            );
            return;
        }

        if (order.getStudent() == null) {
            log.warn(
                    "Campus order {} has no student; notification skipped",
                    event.orderId()
            );
            return;
        }

        NotificationCategory category = event.category();
        String dedupSuffix = event.dedupSuffix();
        String customNote = event.customNote();

        String dedupKey = "ORDER:"
                + order.getId()
                + ":"
                + category.name()
                + ":"
                + dedupSuffix;

        if (outboxRepository.existsByDedupKey(dedupKey)) {
            return;
        }

        User student = order.getStudent();
        String collegeName = order.getCollege().getName();
        String pickupName = order.getPickupPoint().getName();

        String slotLabel = order.getSlot().getSlotName()
                + " ("
                + order.getTargetDeliveryDate()
                + ")";

        String title;
        String inAppMessage;
        String templateKey;
        String subject;
        String emailBody;

        switch (category) {

            case ORDER_PLACED -> {
                templateKey = "ORDER_CONFIRMATION";
                title = "Order Placed · " + order.getOrderNumber();

                inAppMessage = "Your order for "
                        + slotLabel
                        + " via "
                        + order.getVendorName()
                        + " (₹"
                        + order.getTotalPayableInr()
                        + ") has been placed for pickup at "
                        + pickupName
                        + ".";

                subject = "WOLFY Order Placed: " + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your Wolfy campus order "
                                + order.getOrderNumber()
                                + " has been placed.",
                        List.of(
                                "Slot: " + slotLabel,
                                "Pickup Point: " + pickupName,
                                "Vendor: " + order.getVendorName(),
                                "Total Payable: INR " + order.getTotalPayableInr(),
                                "Notice: "
                                        + (order.isMockOrder()
                                        ? "MOCK_DEV sample catalog order."
                                        : "Wolfy campus order.")
                        )
                );
            }

            case ORDER_CONFIRMED -> {
                templateKey = "ORDER_CONFIRMATION";
                title = "Order Confirmed · " + order.getOrderNumber();

                inAppMessage = "Your campus order "
                        + order.getOrderNumber()
                        + " is confirmed for "
                        + slotLabel
                        + ".";

                subject = "WOLFY Order Confirmed: " + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your Wolfy campus order "
                                + order.getOrderNumber()
                                + " has been confirmed for coordination.",
                        List.of(
                                "Slot: " + slotLabel,
                                "Pickup Point: " + pickupName
                        )
                );
            }

            case ORDER_PREPARING -> {
                templateKey = "DISPATCH_UPDATE";
                title = "Preparing Your Order · " + order.getOrderNumber();

                inAppMessage = "Campus batch coordination & preparation started for "
                        + order.getOrderNumber()
                        + ".";

                subject = "WOLFY Order Preparing: " + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Preparation has started for your campus delivery order "
                                + order.getOrderNumber()
                                + ".",
                        List.of(
                                "Slot: " + slotLabel,
                                "Pickup Point: " + pickupName
                        )
                );
            }

            case BATCH_DISPATCHED -> {
                templateKey = "DISPATCH_UPDATE";
                title = "Dispatched to Campus · " + order.getOrderNumber();

                inAppMessage = "Your delivery batch for "
                        + slotLabel
                        + " has been dispatched toward "
                        + pickupName
                        + ".";

                subject = "WOLFY Delivery Dispatched: "
                        + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your Wolfy delivery batch is on the way to "
                                + collegeName
                                + ".",
                        List.of(
                                "Order: " + order.getOrderNumber(),
                                "Pickup Point: " + pickupName
                        )
                );
            }

            case CAMPUS_ARRIVAL, COLLECTION_READY -> {
                templateKey = "COLLECTION_READY";
                title = "Arrived & Ready for Pickup · "
                        + order.getOrderNumber();

                inAppMessage = "Your food arrived at "
                        + pickupName
                        + "! Open My Campus Orders to show your single-use QR pickup pass.";

                subject = "WOLFY Arrived at Campus Pickup: "
                        + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your order "
                                + order.getOrderNumber()
                                + " has arrived at "
                                + pickupName
                                + "!",
                        List.of(
                                "Open Wolfy -> My Campus Orders to present your single-use QR pickup token.",
                                "Note: Please collect your order promptly; no PIN or password is in the QR code."
                        )
                );
            }

            case ORDER_COLLECTED -> {
                templateKey = "COLLECTION_READY";
                title = "Order Collected · " + order.getOrderNumber();

                inAppMessage = "Order "
                        + order.getOrderNumber()
                        + " was verified and collected at "
                        + pickupName
                        + ". Enjoy your meal!";

                subject = "WOLFY Order Collected: "
                        + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your order "
                                + order.getOrderNumber()
                                + " has been marked collected at "
                                + pickupName
                                + ".",
                        List.of("Thank you for ordering with WOLFY!")
                );
            }

            case ORDER_CANCELLED -> {
                templateKey = "ORDER_CANCELLATION";
                title = "Order Cancelled · " + order.getOrderNumber();

                inAppMessage = "Order "
                        + order.getOrderNumber()
                        + " for "
                        + slotLabel
                        + " has been cancelled."
                        + (customNote != null
                        ? " Note: " + customNote
                        : "");

                subject = "WOLFY Order Cancelled: "
                        + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        "Your order "
                                + order.getOrderNumber()
                                + " has been cancelled.",
                        List.of(
                                "Slot: " + slotLabel,
                                customNote != null
                                        ? "Reason: " + customNote
                                        : "Cancelled cleanly."
                        )
                );
            }

            default -> {
                templateKey = "DELIVERY_REMINDER";
                title = "Order Update · " + order.getOrderNumber();

                inAppMessage = customNote != null
                        ? customNote
                        : "Status updated for order " + order.getOrderNumber();

                subject = "WOLFY Update: " + order.getOrderNumber();

                emailBody = buildBrandedEmail(
                        student.getDisplayName(),
                        collegeName,
                        inAppMessage,
                        List.of()
                );
            }
        }

        enqueueAndDispatchSafe(
                dedupKey,
                category.name(),
                order.getCollege(),
                student,
                templateKey,
                subject,
                emailBody,
                title,
                inAppMessage,
                category,
                order.getId(),
                null,
                "/dashboard#orders"
        );
    }

    // -------------------------------------------------------------------------
    // Slot Closure / Holiday Notifications
    // -------------------------------------------------------------------------

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void notifySlotClosureOrHoliday(
            College college,
            CampusSlotOccurrence occurrence,
            List<User> recipients,
            String reason) {

        if (college == null || recipients == null || recipients.isEmpty()) {
            return;
        }

        String suffix = occurrence != null
                ? occurrence.getId().toString()
                : college.getId() + ":" + reason.hashCode();

        for (User student : recipients) {

            String dedupKey = "SLOT_CHANGE:"
                    + suffix
                    + ":"
                    + student.getId();

            if (outboxRepository.existsByDedupKey(dedupKey)) {
                continue;
            }

            String title = occurrence != null
                    ? "Slot Schedule Update · "
                            + occurrence.getSlotNameSnapshot()
                            + " ("
                            + occurrence.getDeliveryDate()
                            + ")"
                    : "Campus Schedule Notice";

            String msg = "Delivery schedule update for "
                    + college.getName()
                    + ": "
                    + reason;

            String body = buildBrandedEmail(
                    student.getDisplayName(),
                    college.getName(),
                    msg,
                    List.of(
                            "You can view open upcoming slots directly in your Wolfy Student Portal."
                    )
            );

            enqueueAndDispatchSafe(
                    dedupKey,
                    "SLOT_CHANGE",
                    college,
                    student,
                    "SCHEDULE_CHANGE",
                    "WOLFY Schedule Update: " + college.getName(),
                    body,
                    title,
                    msg,
                    NotificationCategory.SLOT_CHANGE,
                    null,
                    null,
                    "/dashboard"
            );
        }
    }

    // -------------------------------------------------------------------------
    // Scheduled Order Reminders
    // -------------------------------------------------------------------------

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void sendScheduledReminderForOrder(
            CampusOrder order,
            String reminderWindowTag) {

        if (order == null || order.getStudent() == null) {
            return;
        }

        String dedupKey = "REMINDER:"
                + order.getId()
                + ":"
                + reminderWindowTag;

        if (outboxRepository.existsByDedupKey(dedupKey)) {
            return;
        }

        User student = order.getStudent();

        String title = "Upcoming Campus Delivery · "
                + order.getSlot().getSlotName();

        String msg = "Reminder: order "
                + order.getOrderNumber()
                + " is scheduled for "
                + order.getTargetDeliveryDate()
                + " at "
                + order.getPickupPoint().getName()
                + ".";

        String body = buildBrandedEmail(
                student.getDisplayName(),
                order.getCollege().getName(),
                msg,
                List.of(
                        "Slot window: "
                                + order.getSlot().getStartTime()
                                + " - "
                                + order.getSlot().getEndTime()
                )
        );

        enqueueAndDispatchSafe(
                dedupKey,
                "DELIVERY_REMINDER",
                order.getCollege(),
                student,
                "DELIVERY_REMINDER",
                "WOLFY Scheduled Delivery Reminder: "
                        + order.getOrderNumber(),
                body,
                title,
                msg,
                NotificationCategory.SLOT_CHANGE,
                order.getId(),
                null,
                "/dashboard#orders"
        );
    }

    // -------------------------------------------------------------------------
    // Campus Announcements
    // -------------------------------------------------------------------------

    @Transactional
    public int publishCampusAnnouncement(
            WolfyPrincipal principal,
            UUID collegeId,
            PublishCampusAnnouncementRequest request) {

        College college = collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "COLLEGE_NOT_FOUND",
                        "College not found"
                ));

        List<User> students =
                userRepository.findAllByCollegeIdAndRoleOrderByCreatedAtDesc(
                        collegeId,
                        UserRole.STUDENT
                );

        String batchTag = Instant.now(clock).toEpochMilli()
                + "-"
                + UUID.randomUUID().toString().substring(0, 6);

        int sent = 0;

        for (User student : students) {

            String dedupKey = "ANNOUNCE:"
                    + collegeId
                    + ":"
                    + batchTag
                    + ":"
                    + student.getId();

            enqueueAndDispatchSafe(
                    dedupKey,
                    "CAMPUS_ANNOUNCEMENT",
                    college,
                    student,
                    "CAMPUS_ANNOUNCEMENT",
                    "WOLFY Campus Announcement: "
                            + request.title().trim(),
                    buildBrandedEmail(
                            student.getDisplayName(),
                            college.getName(),
                            request.message().trim(),
                            List.of()
                    ),
                    request.title().trim(),
                    request.message().trim(),
                    NotificationCategory.CAMPUS_ANNOUNCEMENT,
                    null,
                    null,
                    "/dashboard"
            );

            sent++;
        }

        return sent;
    }

    // -------------------------------------------------------------------------
    // Student Notification Center APIs
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public StudentNotificationsPageResponse listStudentNotifications(
            WolfyPrincipal principal,
            int page,
            int size) {

        if (principal == null || principal.userId() == null) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "UNAUTHENTICATED",
                    "Student authentication is required"
            );
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(size, 50));

        UUID recipientUserId = principal.userId();

        Page<CampusNotification> result =
                notificationRepository.findAllForRecipient(
                        recipientUserId,
                        PageRequest.of(safePage, safeSize)
                );

        long unread =
                notificationRepository.countUnreadForRecipient(
                        recipientUserId
                );

        return new StudentNotificationsPageResponse(
                unread,
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages(),
                result.getContent()
                        .stream()
                        .map(CampusNotificationView::from)
                        .toList()
        );
    }

    @Transactional
    public CampusNotificationView markNotificationRead(
            WolfyPrincipal principal,
            UUID notificationId) {

        CampusNotification notif = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "NOTIFICATION_NOT_FOUND",
                        "Notification not found"
                ));

        if (!notif.getRecipientUser().getId().equals(principal.userId())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "FORBIDDEN",
                    "Students can only manage their own notifications"
            );
        }

        if (!notif.isRead()) {
            notif.setRead(true);
            notif.setReadAt(Instant.now(clock));
            notif = notificationRepository.save(notif);
        }

        return CampusNotificationView.from(notif);
    }

    @Transactional
    public int markAllStudentNotificationsRead(
            WolfyPrincipal principal) {

        return notificationRepository.markAllReadByRecipient(
                principal.userId(),
                Instant.now(clock)
        );
    }

    // -------------------------------------------------------------------------
    // Admin Outbox Inspection & Retry Processing
    // -------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public AdminNotificationsOverviewResponse getCollegeOutboxOverview(
            UUID collegeId) {

        List<NotificationOutboxEvent> events =
                outboxRepository.findTop100ByCollegeIdOrderByCreatedAtDesc(
                        collegeId
                );

        return buildOverview(events);
    }

    @Transactional(readOnly = true)
    public AdminNotificationsOverviewResponse getPlatformOutboxOverview() {

        List<NotificationOutboxEvent> events =
                outboxRepository.findTop100ByOrderByCreatedAtDesc();

        return buildOverview(events);
    }

    private AdminNotificationsOverviewResponse buildOverview(
            List<NotificationOutboxEvent> events) {

        long problem = events.stream()
                .filter(e -> PROBLEM_STATUSES.contains(e.getStatus()))
                .count();

        long accepted = events.stream()
                .filter(e -> e.getStatus() == OutboxDeliveryStatus.SMTP_ACCEPTED)
                .count();

        long inApp = events.stream()
                .filter(e -> e.getStatus() == OutboxDeliveryStatus.IN_APP_ONLY)
                .count();

        return new AdminNotificationsOverviewResponse(
                emailProvider.isConfigured(),
                emailProvider.providerName(),
                problem,
                accepted,
                inApp,
                events.stream()
                        .map(NotificationOutboxView::from)
                        .toList()
        );
    }

    @Scheduled(
            fixedDelayString = "${wolfy.notifications.outbox.interval-ms:60000}",
            initialDelayString = "20000"
    )
    @Transactional
    public void processPendingOutboxBatch() {

        Instant now = Instant.now(clock);

        List<NotificationOutboxEvent> due =
                outboxRepository.findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                        RETRYABLE,
                        now
                );

        for (NotificationOutboxEvent event : due) {
            attemptDelivery(event);
        }
    }

    @Transactional
    public int retryCollegeFailedOutbox(UUID collegeId) {

        List<NotificationOutboxEvent> failed =
                outboxRepository.findTop100ByCollegeIdOrderByCreatedAtDesc(
                        collegeId
                ).stream()
                        .filter(e ->
                                e.getStatus() == OutboxDeliveryStatus.FAILED
                                        || e.getStatus() == OutboxDeliveryStatus.DEAD_LETTER
                        )
                        .toList();

        int retried = 0;

        for (NotificationOutboxEvent event : failed) {

            event.setStatus(OutboxDeliveryStatus.PENDING);
            event.setNextAttemptAt(Instant.now(clock));

            outboxRepository.save(event);
            attemptDelivery(event);

            retried++;
        }

        return retried;
    }

    // -------------------------------------------------------------------------
    // Core Outbox Enqueue + Safe Attempt
    // -------------------------------------------------------------------------

    private void enqueueAndDispatchSafe(
            String dedupKey,
            String eventType,
            College college,
            User recipient,
            String templateKey,
            String subject,
            String bodyText,
            String inAppTitle,
            String inAppMessage,
            NotificationCategory category,
            UUID relatedOrderId,
            UUID relatedFlexibleId,
            String actionUrl) {

        try {

            if (!notificationRepository.existsByEventDedupKey(dedupKey)) {

                CampusNotification notif = new CampusNotification();

                notif.setRecipientUser(recipient);
                notif.setCollege(college);
                notif.setCategory(category);
                notif.setTitle(truncate(inAppTitle, 180));
                notif.setMessage(truncate(inAppMessage, 600));
                notif.setRelatedOrderId(relatedOrderId);
                notif.setRelatedFlexibleRequestId(relatedFlexibleId);
                notif.setActionUrl(actionUrl);
                notif.setEventDedupKey(dedupKey);

                try {
                    notificationRepository.saveAndFlush(notif);
                } catch (DataIntegrityViolationException ignoredDuplicate) {
                    // Concurrent deduplication guard.
                }
            }

            if (outboxRepository.existsByDedupKey(dedupKey)) {
                return;
            }

            NotificationOutboxEvent event = new NotificationOutboxEvent();

            event.setDedupKey(dedupKey);
            event.setEventType(eventType);
            event.setCollegeId(college != null ? college.getId() : null);
            event.setRecipientUserId(recipient.getId());
            event.setRecipientEmail(recipient.getEmail());
            event.setTemplateKey(templateKey);
            event.setSubject(truncate(subject, 200));
            event.setBodyText(truncate(bodyText, 4000));
            event.setInAppTitle(truncate(inAppTitle, 180));
            event.setInAppMessage(truncate(inAppMessage, 600));
            event.setInAppCategory(category);
            event.setRelatedOrderId(relatedOrderId);
            event.setRelatedFlexibleRequestId(relatedFlexibleId);
            event.setStatus(OutboxDeliveryStatus.PENDING);
            event.setMaxAttempts(3);
            event.setNextAttemptAt(Instant.now(clock));

            NotificationOutboxEvent saved =
                    outboxRepository.saveAndFlush(event);

            attemptDelivery(saved);

        } catch (Exception ex) {

            log.warn(
                    "Notification enqueue/dispatch encountered non-fatal error for dedupKey {}: {}",
                    dedupKey,
                    ex.getClass().getSimpleName(),
                    ex
            );
        }
    }

    // -------------------------------------------------------------------------
    // Email Delivery
    // -------------------------------------------------------------------------

    private void attemptDelivery(NotificationOutboxEvent event) {

        Instant now = Instant.now(clock);

        event.setAttemptCount(event.getAttemptCount() + 1);
        event.setLastAttemptAt(now);

        if (!emailProvider.isConfigured()) {

            event.setStatus(OutboxDeliveryStatus.IN_APP_ONLY);
            event.setEmailProvider("NONE");
            event.setLastError(
                    "SMTP not configured — recorded as in-app notification only"
            );

            outboxRepository.save(event);
            return;
        }

        EmailDispatchResult result = emailProvider.sendTextEmail(
                event.getRecipientEmail(),
                event.getSubject(),
                event.getBodyText()
        );

        event.setEmailProvider(result.providerName());

        if (result.status() == EmailDispatchStatus.SMTP_ACCEPTED) {

            event.setStatus(OutboxDeliveryStatus.SMTP_ACCEPTED);
            event.setLastError(null);

        } else {

            event.setLastError(truncate(result.errorDetail(), 480));

            if (event.getAttemptCount() >= event.getMaxAttempts()) {

                event.setStatus(OutboxDeliveryStatus.DEAD_LETTER);

            } else {

                event.setStatus(OutboxDeliveryStatus.FAILED);

                long backoffSeconds =
                        (long) Math.pow(2, event.getAttemptCount()) * 30L;

                event.setNextAttemptAt(now.plusSeconds(backoffSeconds));
            }
        }

        outboxRepository.save(event);
    }

    // -------------------------------------------------------------------------
    // Branded Wolfy Email Template
    // -------------------------------------------------------------------------

    private String buildBrandedEmail(
            String studentName,
            String collegeName,
            String headline,
            List<String> bullets) {

        StringBuilder sb = new StringBuilder();

        sb.append("WOLFY — Scheduled Campus Food Delivery\n");
        sb.append("======================================\n\n");

        sb.append("Hi ")
                .append(studentName != null ? studentName : "Student")
                .append(",\n\n");

        sb.append(headline).append("\n");

        if (!bullets.isEmpty()) {

            sb.append("\n");

            for (String bullet : bullets) {
                sb.append("• ").append(bullet).append("\n");
            }
        }

        sb.append("\nCampus: ")
                .append(collegeName != null ? collegeName : "Your Wolfy Campus")
                .append("\n");

        sb.append(
                "Manage your orders inside your Wolfy Student Portal. "
                        + "This message confirms Wolfy sent it to the mail server, "
                        + "not that it reached your inbox.\n"
        );

        return sb.toString();
    }

    // -------------------------------------------------------------------------
    // Utility
    // -------------------------------------------------------------------------

    private String truncate(String val, int max) {

        if (val == null) {
            return "";
        }

        return val.length() > max
                ? val.substring(0, max)
                : val;
    }
}

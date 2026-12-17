package com.wolfy.backend.api.dto;

import com.wolfy.backend.domain.CampusNotification;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusPickupQrToken;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.NotificationOutboxEvent;
import com.wolfy.backend.domain.OutboxDeliveryStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class NotificationAndQrDtos {

    private NotificationAndQrDtos() {
    }

    public record CampusNotificationView(
            UUID id,
            NotificationCategory category,
            String title,
            String message,
            UUID relatedOrderId,
            UUID relatedFlexibleRequestId,
            String actionUrl,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {
        public static CampusNotificationView from(CampusNotification n) {
            return new CampusNotificationView(
                    n.getId(),
                    n.getCategory(),
                    n.getTitle(),
                    n.getMessage(),
                    n.getRelatedOrderId(),
                    n.getRelatedFlexibleRequestId(),
                    n.getActionUrl(),
                    n.isRead(),
                    n.getReadAt(),
                    n.getCreatedAt()
            );
        }
    }

    public record StudentNotificationsPageResponse(
            long unreadCount,
            int page,
            int size,
            long totalElements,
            int totalPages,
            List<CampusNotificationView> items
    ) {
    }

    public record NotificationOutboxView(
            UUID id,
            String eventType,
            String templateKey,
            String subject,
            String maskedRecipientEmail,
            OutboxDeliveryStatus status,
            int attemptCount,
            int maxAttempts,
            String emailProvider,
            String lastError,
            Instant nextAttemptAt,
            Instant lastAttemptAt,
            Instant createdAt
    ) {
        public static NotificationOutboxView from(NotificationOutboxEvent e) {
            return new NotificationOutboxView(
                    e.getId(),
                    e.getEventType(),
                    e.getTemplateKey(),
                    e.getSubject(),
                    maskEmail(e.getRecipientEmail()),
                    e.getStatus(),
                    e.getAttemptCount(),
                    e.getMaxAttempts(),
                    e.getEmailProvider(),
                    e.getLastError(),
                    e.getNextAttemptAt(),
                    e.getLastAttemptAt(),
                    e.getCreatedAt()
            );
        }

        private static String maskEmail(String email) {
            if (email == null || email.isBlank() || !email.contains("@")) {
                return "—";
            }
            int at = email.indexOf('@');
            String local = email.substring(0, at);
            String domain = email.substring(at);
            String prefix = local.length() <= 2 ? local : local.substring(0, 2);
            return prefix + "***" + domain;
        }
    }

    public record AdminNotificationsOverviewResponse(
            boolean emailConfigured,
            String emailProvider,
            long pendingOrFailedCount,
            long smtpAcceptedCount,
            long inAppOnlyCount,
            List<NotificationOutboxView> recentEvents
    ) {
    }

    public record PublishCampusAnnouncementRequest(
            @NotBlank(message = "Announcement title is required")
            @Size(max = 140, message = "Title must be 140 characters or fewer")
            String title,
            @NotBlank(message = "Announcement message is required")
            @Size(max = 500, message = "Message must be 500 characters or fewer")
            String message
    ) {
    }

    public record StudentPickupQrResponse(
            UUID tokenId,
            UUID orderId,
            String orderNumber,
            CampusOrderStatus orderStatus,
            UUID pickupPointId,
            String pickupPointName,
            String qrPayload,
            String rawToken,
            Instant expiresAt,
            Instant usedAt,
            boolean active,
            int regenerationCount
    ) {
    }

    public record VerifyPickupQrRequest(
            @NotBlank(message = "QR payload or token is required")
            @Size(max = 200, message = "Token is too long")
            String token,
            UUID expectedPickupPointId,
            @Size(max = 300, message = "Note must be 300 characters or fewer")
            String note
    ) {
    }

    public record VerifyPickupQrResponse(
            boolean verified,
            UUID orderId,
            String orderNumber,
            CampusOrderStatus orderStatus,
            String studentName,
            UUID pickupPointId,
            String pickupPointName,
            Instant collectedAt,
            String message
    ) {
    }

    public record PickupVerificationHistoryView(
            UUID tokenId,
            UUID orderId,
            String orderNumber,
            String studentName,
            String pickupPointName,
            Instant usedAt,
            UUID usedByAdminId
    ) {
        public static PickupVerificationHistoryView from(CampusPickupQrToken t) {
            return new PickupVerificationHistoryView(
                    t.getId(),
                    t.getOrder().getId(),
                    t.getOrder().getOrderNumber(),
                    t.getStudent().getDisplayName(),
                    t.getPickupPoint().getName(),
                    t.getUsedAt(),
                    t.getUsedByAdminId()
            );
        }
    }
}

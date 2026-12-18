
package com.wolfy.backend.service;

import com.wolfy.backend.domain.NotificationCategory;
import java.util.UUID;

public record CampusOrderLifecycleNotificationEvent(
        UUID orderId,
        NotificationCategory category,
        String dedupSuffix,
        String customNote) {
}

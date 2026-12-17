package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.NotificationAndQrDtos.CampusNotificationView;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.StudentNotificationsPageResponse;
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.CampusNotificationService;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student Notification Center endpoints (strictly recipient-scoped).
 */
@RestController
@RequestMapping("/api/v1/students/notifications")
@PreAuthorize("hasRole('STUDENT')")
public class StudentNotificationController {

    private final CampusNotificationService notificationService;

    public StudentNotificationController(CampusNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public StudentNotificationsPageResponse listNotifications(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return notificationService.listStudentNotifications(principal, page, size);
    }

    @PatchMapping("/{notificationId}/read")
    public CampusNotificationView markRead(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID notificationId) {
        return notificationService.markNotificationRead(principal, notificationId);
    }

    @PostMapping("/read-all")
    public Map<String, Object> markAllRead(@AuthenticationPrincipal WolfyPrincipal principal) {
        int updated = notificationService.markAllStudentNotificationsRead(principal);
        return Map.of("markedReadCount", updated);
    }
}

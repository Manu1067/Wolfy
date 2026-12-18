package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.CampusNotification;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.CampusNotificationRepository;
import com.wolfy.backend.repository.UserRepository;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Loads the full context (so every repository query is validated at startup) and checks bulk mark-as-read. */
@SpringBootTest
@Transactional
class CampusNotificationRepositoryTests {

    @Autowired
    private CampusNotificationRepository notifications;

    @Autowired
    private UserRepository users;

    private User student(String label) {
        User u = new User();
        u.setEmail("notif." + label + "." + UUID.randomUUID() + "@iiitt.ac.in");
        u.setDisplayName("Notif " + label);
        u.setRole(UserRole.STUDENT);
        u.setPasswordHash("not-a-real-hash");
        u.setAccountStatus(AccountStatus.ACTIVE);
        u.setEmailVerified(true);
        return users.save(u);
    }

    private CampusNotification notification(User recipient, boolean read, Instant readAt) {
        CampusNotification n = new CampusNotification();
        n.setId(UUID.randomUUID());
        n.setRecipientUser(recipient);
        n.setCategory(NotificationCategory.ORDER_PLACED);
        n.setTitle("Title");
        n.setMessage("Message");
        n.setRead(read);
        n.setReadAt(readAt);
        return notifications.save(n);
    }

    @Test
    void marksOnlyTheRecipientsUnreadNotificationsAsRead() {
        User a = student("a");
        User b = student("b");
        Instant earlier = Instant.parse("2026-01-01T00:00:00Z");
        CampusNotification aUnread1 = notification(a, false, null);
        CampusNotification aUnread2 = notification(a, false, null);
        CampusNotification aAlreadyRead = notification(a, true, earlier);
        CampusNotification bUnread = notification(b, false, null);
        notifications.flush();

        Instant now = Instant.parse("2026-12-18T10:00:00Z");
        int updated = notifications.markAllReadByRecipient(a.getId(), now);

        assertThat(updated).isEqualTo(2);
        assertThat(notifications.findById(aUnread1.getId()).orElseThrow().isRead()).isTrue();
        assertThat(notifications.findById(aUnread1.getId()).orElseThrow().getReadAt()).isEqualTo(now);
        assertThat(notifications.findById(aUnread2.getId()).orElseThrow().getReadAt()).isEqualTo(now);
        // Previously read notification keeps its original readAt.
        assertThat(notifications.findById(aAlreadyRead.getId()).orElseThrow().getReadAt()).isEqualTo(earlier);
        // Another recipient is untouched.
        CampusNotification otherUser = notifications.findById(bUnread.getId()).orElseThrow();
        assertThat(otherUser.isRead()).isFalse();
        assertThat(otherUser.getReadAt()).isNull();
        assertThat(notifications.countByRecipientUserIdAndReadFalse(a.getId())).isZero();
        assertThat(notifications.countByRecipientUserIdAndReadFalse(b.getId())).isEqualTo(1);
    }

    @Test
    void handlesRecipientWithNoNotifications() {
        User lonely = student("none");
        assertThat(notifications.markAllReadByRecipient(lonely.getId(), Instant.now())).isZero();
        assertThat(notifications.markAllReadByRecipient(UUID.randomUUID(), Instant.now())).isZero();
    }
}

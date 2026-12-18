
package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusNotification;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampusNotificationRepository
        extends JpaRepository<CampusNotification, UUID> {

    @Query("""
            SELECT n
            FROM CampusNotification n
            WHERE n.recipientUser.id = :recipientUserId
            ORDER BY n.createdAt DESC
            """)
    Page<CampusNotification> findAllForRecipient(
            @Param("recipientUserId") UUID recipientUserId,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(n)
            FROM CampusNotification n
            WHERE n.recipientUser.id = :recipientUserId
              AND n.read = false
            """)
    long countUnreadForRecipient(
            @Param("recipientUserId") UUID recipientUserId
    );

    boolean existsByEventDedupKey(String eventDedupKey);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            UPDATE CampusNotification n
            SET n.read = true, n.readAt = :now
            WHERE n.recipientUser.id = :userId
              AND n.read = false
            """)
    int markAllReadByRecipient(
            @Param("userId") UUID userId,
            @Param("now") Instant now
    );
}

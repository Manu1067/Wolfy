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

public interface CampusNotificationRepository extends JpaRepository<CampusNotification, UUID> {

    Page<CampusNotification> findAllByRecipientUserIdOrderByCreatedAtDesc(UUID recipientUserId, Pageable pageable);

    long countByRecipientUserIdAndReadFalse(UUID recipientUserId);

    boolean existsByEventDedupKey(String eventDedupKey);

    @Modifying
    @Query("UPDATE CampusNotification n SET n.read = true, n.readAt = :now WHERE n.recipientUserId = :userId AND n.read = false")
    int markAllReadByRecipient(@Param("userId") UUID userId, @Param("now") Instant now);
}

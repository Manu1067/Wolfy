package com.wolfy.backend.repository;

import com.wolfy.backend.domain.NotificationOutboxEvent;
import com.wolfy.backend.domain.OutboxDeliveryStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationOutboxEventRepository extends JpaRepository<NotificationOutboxEvent, UUID> {

    boolean existsByDedupKey(String dedupKey);

    List<NotificationOutboxEvent> findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
            Collection<OutboxDeliveryStatus> statuses, Instant now);

    List<NotificationOutboxEvent> findTop100ByCollegeIdOrderByCreatedAtDesc(UUID collegeId);

    List<NotificationOutboxEvent> findTop100ByOrderByCreatedAtDesc();

    long countByStatusIn(Collection<OutboxDeliveryStatus> statuses);

    long countByCollegeIdAndStatusIn(UUID collegeId, Collection<OutboxDeliveryStatus> statuses);
}

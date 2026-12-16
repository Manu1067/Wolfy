package com.wolfy.backend.repository;

import com.wolfy.backend.domain.FlexibleOffSlotStatusHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FlexibleOffSlotStatusHistoryRepository extends JpaRepository<FlexibleOffSlotStatusHistory, UUID> {
    List<FlexibleOffSlotStatusHistory> findAllByRequestIdOrderByCreatedAtAsc(UUID requestId);
}

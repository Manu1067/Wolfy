package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusBatchStatusHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusBatchStatusHistoryRepository extends JpaRepository<CampusBatchStatusHistory, UUID> {
    List<CampusBatchStatusHistory> findAllByBatchIdOrderByCreatedAtAsc(UUID batchId);
}

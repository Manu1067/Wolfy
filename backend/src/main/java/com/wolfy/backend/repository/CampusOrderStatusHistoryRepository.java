package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusOrderStatusHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusOrderStatusHistoryRepository extends JpaRepository<CampusOrderStatusHistory, UUID> {
    List<CampusOrderStatusHistory> findAllByOrderIdOrderByCreatedAtAsc(UUID orderId);
}

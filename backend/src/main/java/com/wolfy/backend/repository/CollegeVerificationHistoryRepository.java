package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CollegeVerificationHistory;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollegeVerificationHistoryRepository extends JpaRepository<CollegeVerificationHistory, UUID> {
    List<CollegeVerificationHistory> findAllByCollegeIdOrderByCreatedAtDesc(UUID collegeId);
}

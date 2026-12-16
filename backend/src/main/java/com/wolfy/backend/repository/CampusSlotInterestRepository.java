package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusSlotInterest;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusSlotInterestRepository extends JpaRepository<CampusSlotInterest, UUID> {
    Optional<CampusSlotInterest> findByStudentIdAndSlotIdAndTargetDate(UUID studentId, UUID slotId, LocalDate targetDate);

    @EntityGraph(attributePaths = {"slot"})
    List<CampusSlotInterest> findAllByStudentIdOrderByTargetDateDescCreatedAtDesc(UUID studentId);

    @EntityGraph(attributePaths = {"slot", "student"})
    List<CampusSlotInterest> findAllByCollegeIdAndTargetDateOrderByCreatedAtDesc(UUID collegeId, LocalDate targetDate);

    @EntityGraph(attributePaths = {"slot"})
    List<CampusSlotInterest> findAllByCollegeIdAndTargetDateBetween(UUID collegeId, LocalDate startDate, LocalDate endDate);

    @EntityGraph(attributePaths = {"college", "slot"})
    List<CampusSlotInterest> findAllByTargetDateBetween(LocalDate startDate, LocalDate endDate);

    long countByCollegeIdAndSlotIdAndTargetDate(UUID collegeId, UUID slotId, LocalDate targetDate);

    long countByCollegeId(UUID collegeId);
}

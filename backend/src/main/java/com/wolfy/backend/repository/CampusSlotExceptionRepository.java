package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusSlotException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusSlotExceptionRepository extends JpaRepository<CampusSlotException, UUID> {
    @EntityGraph(attributePaths = {"slot"})
    List<CampusSlotException> findAllByCollegeIdAndExceptionDateBetweenOrderByExceptionDateAsc(
            UUID collegeId, LocalDate fromDate, LocalDate toDate);

    List<CampusSlotException> findAllByCollegeIdAndExceptionDate(UUID collegeId, LocalDate exceptionDate);
}

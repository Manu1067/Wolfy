package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusSlotOccurrenceRepository extends JpaRepository<CampusSlotOccurrence, UUID> {

    @EntityGraph(attributePaths = {"slot", "pickupPoint"})
    Optional<CampusSlotOccurrence> findWithDetailsByIdAndCollegeId(UUID id, UUID collegeId);

    Optional<CampusSlotOccurrence> findByCollegeIdAndSlotIdAndDeliveryDate(
            UUID collegeId, UUID slotId, LocalDate deliveryDate);

    @EntityGraph(attributePaths = {"slot", "pickupPoint"})
    List<CampusSlotOccurrence> findAllByCollegeIdAndDeliveryDateBetweenOrderByDeliveryDateAscStartTimeAsc(
            UUID collegeId, LocalDate startDate, LocalDate endDate);

    @EntityGraph(attributePaths = {"slot", "pickupPoint"})
    List<CampusSlotOccurrence> findAllByCollegeIdAndDeliveryDateBetweenAndStatusOrderByDeliveryDateAscStartTimeAsc(
            UUID collegeId, LocalDate startDate, LocalDate endDate, SlotOccurrenceStatus status);
}

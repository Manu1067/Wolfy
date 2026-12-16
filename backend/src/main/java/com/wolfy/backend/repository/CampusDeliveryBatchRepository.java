package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusDeliveryBatch;
import com.wolfy.backend.domain.CampusDeliveryBatchStatus;
import com.wolfy.backend.domain.CampusSlotType;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusDeliveryBatchRepository extends JpaRepository<CampusDeliveryBatch, UUID> {

    @EntityGraph(attributePaths = {"occurrence", "slot", "pickupPoint"})
    Optional<CampusDeliveryBatch> findWithDetailsByIdAndCollegeId(UUID id, UUID collegeId);

    @EntityGraph(attributePaths = {"occurrence", "slot", "pickupPoint"})
    List<CampusDeliveryBatch> findAllByCollegeIdOrderByDeliveryDateDescWindowStartAscCreatedAtDesc(UUID collegeId);

    @EntityGraph(attributePaths = {"occurrence", "slot", "pickupPoint"})
    List<CampusDeliveryBatch> findAllByCollegeIdAndBatchModeOrderByDeliveryDateDescWindowStartAscCreatedAtDesc(
            UUID collegeId, CampusSlotType batchMode);

    @EntityGraph(attributePaths = {"occurrence", "slot", "pickupPoint"})
    List<CampusDeliveryBatch> findAllByCollegeIdAndDeliveryDateOrderByWindowStartAscCreatedAtDesc(
            UUID collegeId, LocalDate deliveryDate);

    long countByCollegeIdAndStatusIn(UUID collegeId, Collection<CampusDeliveryBatchStatus> statuses);
}

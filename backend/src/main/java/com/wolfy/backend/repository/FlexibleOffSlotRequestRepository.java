package com.wolfy.backend.repository;

import com.wolfy.backend.domain.FlexibleOffSlotRequest;
import com.wolfy.backend.domain.FlexibleOffSlotRequestStatus;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FlexibleOffSlotRequestRepository extends JpaRepository<FlexibleOffSlotRequest, UUID> {

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch", "college", "student"})
    Optional<FlexibleOffSlotRequest> findWithDetailsById(UUID id);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch"})
    List<FlexibleOffSlotRequest> findAllByStudentIdOrderByCreatedAtDesc(UUID studentId);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch", "student"})
    List<FlexibleOffSlotRequest> findAllByCollegeIdOrderByRequestedDeliveryDateDescCreatedAtDesc(UUID collegeId);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch", "student"})
    List<FlexibleOffSlotRequest> findAllByCollegeIdAndRequestedDeliveryDateOrderByCreatedAtDesc(
            UUID collegeId, LocalDate requestedDeliveryDate);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch"})
    List<FlexibleOffSlotRequest> findAllByCollegeIdAndDemandWindowKeyAndStatusNotIn(
            UUID collegeId, String demandWindowKey, Collection<FlexibleOffSlotRequestStatus> excludedStatuses);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "deliveryBatch", "student"})
    List<FlexibleOffSlotRequest> findAllByDeliveryBatchIdOrderByCreatedAtAsc(UUID deliveryBatchId);

    long countByDeliveryBatchId(UUID deliveryBatchId);

    @Query("""
            SELECT COALESCE(SUM(r.itemSubtotalInr), 0)
            FROM FlexibleOffSlotRequest r
            WHERE r.college.id = :collegeId
              AND r.demandWindowKey = :demandWindowKey
              AND r.status NOT IN :excludedStatuses
            """)
    BigDecimal sumItemSubtotalByCollegeWindowExcludingStatuses(
            @Param("collegeId") UUID collegeId,
            @Param("demandWindowKey") String demandWindowKey,
            @Param("excludedStatuses") Collection<FlexibleOffSlotRequestStatus> excludedStatuses);

    @Query("""
            SELECT COUNT(DISTINCT r.student.id)
            FROM FlexibleOffSlotRequest r
            WHERE r.college.id = :collegeId
              AND r.demandWindowKey = :demandWindowKey
              AND r.status NOT IN :excludedStatuses
            """)
    long countDistinctStudentsByCollegeWindowExcludingStatuses(
            @Param("collegeId") UUID collegeId,
            @Param("demandWindowKey") String demandWindowKey,
            @Param("excludedStatuses") Collection<FlexibleOffSlotRequestStatus> excludedStatuses);

    long countByCollegeIdAndDemandWindowKeyAndStatusNotIn(
            UUID collegeId, String demandWindowKey, Collection<FlexibleOffSlotRequestStatus> excludedStatuses);

    boolean existsByActiveDedupKey(String activeDedupKey);
}

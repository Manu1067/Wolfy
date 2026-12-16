package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusSlotType;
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

public interface CampusOrderRepository extends JpaRepository<CampusOrder, UUID> {

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "college"})
    List<CampusOrder> findAllByStudentIdOrderByCreatedAtDesc(UUID studentId);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "student"})
    List<CampusOrder> findAllByCollegeIdOrderByCreatedAtDesc(UUID collegeId);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "college", "student", "occurrence", "deliveryBatch"})
    Optional<CampusOrder> findWithDetailsById(UUID id);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "student", "occurrence", "deliveryBatch"})
    List<CampusOrder> findAllByDeliveryBatchIdOrderByCreatedAtAsc(UUID deliveryBatchId);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items", "student", "occurrence"})
    List<CampusOrder> findAllByCollegeIdAndOccurrenceIdAndDeliveryBatchIsNullAndStatusNotInOrderByCreatedAtAsc(
            UUID collegeId, UUID occurrenceId, Collection<CampusOrderStatus> excludedStatuses);

    long countByDeliveryBatchId(UUID deliveryBatchId);

    long countByCollegeIdAndOccurrenceIdAndStatusNotIn(
            UUID collegeId, UUID occurrenceId, Collection<CampusOrderStatus> excludedStatuses);

    @Query("""
            SELECT COALESCE(SUM(o.itemSubtotalInr), 0)
            FROM CampusOrder o
            WHERE o.college.id = :collegeId
              AND o.orderMode = :orderMode
              AND o.targetDeliveryDate = :targetDate
              AND o.status NOT IN :excludedStatuses
            """)
    BigDecimal sumItemSubtotalByCollegeModeDateExcludingStatuses(
            @Param("collegeId") UUID collegeId,
            @Param("orderMode") CampusSlotType orderMode,
            @Param("targetDate") LocalDate targetDate,
            @Param("excludedStatuses") Collection<CampusOrderStatus> excludedStatuses);

    long countByCollegeIdAndSlotIdAndTargetDeliveryDateAndStatusNotIn(
            UUID collegeId,
            UUID slotId,
            LocalDate targetDeliveryDate,
            Collection<CampusOrderStatus> excludedStatuses);

    @EntityGraph(attributePaths = {"slot", "pickupPoint", "items"})
    List<CampusOrder> findAllByCollegeIdAndTargetDeliveryDate(UUID collegeId, LocalDate targetDeliveryDate);

    @EntityGraph(attributePaths = {"slot", "items"})
    List<CampusOrder> findAllByCollegeIdAndTargetDeliveryDateBetween(
            UUID collegeId, LocalDate startDate, LocalDate endDate);

    @EntityGraph(attributePaths = {"college", "slot", "items"})
    List<CampusOrder> findAllByTargetDeliveryDateBetween(LocalDate startDate, LocalDate endDate);

    @Query("""
            SELECT COUNT(DISTINCT o.student.id)
            FROM CampusOrder o
            WHERE o.college.id = :collegeId
              AND o.orderMode = :orderMode
              AND o.targetDeliveryDate = :targetDate
              AND o.status NOT IN :excludedStatuses
            """)
    long countDistinctStudentsByCollegeModeDateExcludingStatuses(
            @Param("collegeId") UUID collegeId,
            @Param("orderMode") CampusSlotType orderMode,
            @Param("targetDate") LocalDate targetDate,
            @Param("excludedStatuses") Collection<CampusOrderStatus> excludedStatuses);
}

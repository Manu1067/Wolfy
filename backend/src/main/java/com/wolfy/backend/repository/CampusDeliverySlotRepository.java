package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusSlotType;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampusDeliverySlotRepository extends JpaRepository<CampusDeliverySlot, UUID> {
    List<CampusDeliverySlot> findAllByCollegeIdOrderBySlotTypeAscStartTimeAsc(UUID collegeId);
    List<CampusDeliverySlot> findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(UUID collegeId);
    Optional<CampusDeliverySlot> findByIdAndCollegeId(UUID id, UUID collegeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM CampusDeliverySlot s WHERE s.id = :id AND s.college.id = :collegeId")
    Optional<CampusDeliverySlot> findByIdAndCollegeIdForUpdate(@Param("id") UUID id, @Param("collegeId") UUID collegeId);

    Optional<CampusDeliverySlot> findFirstByCollegeIdAndSlotTypeAndActiveTrueOrderByStartTimeAsc(
            UUID collegeId, CampusSlotType slotType);

    boolean existsByCollegeIdAndSlotCodeIgnoreCase(UUID collegeId, String slotCode);
    boolean existsByCollegeIdAndSlotCodeIgnoreCaseAndIdNot(UUID collegeId, String slotCode, UUID id);
    long countByActiveTrueAndPausedFalse();
}

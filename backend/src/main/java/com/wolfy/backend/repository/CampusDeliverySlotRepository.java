package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusDeliverySlot;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusDeliverySlotRepository extends JpaRepository<CampusDeliverySlot, UUID> {
    List<CampusDeliverySlot> findAllByCollegeIdOrderBySlotTypeAscStartTimeAsc(UUID collegeId);
    List<CampusDeliverySlot> findAllByCollegeIdAndActiveTrueOrderBySlotTypeAscStartTimeAsc(UUID collegeId);
    Optional<CampusDeliverySlot> findByIdAndCollegeId(UUID id, UUID collegeId);
    boolean existsByCollegeIdAndSlotCodeIgnoreCase(UUID collegeId, String slotCode);
    boolean existsByCollegeIdAndSlotCodeIgnoreCaseAndIdNot(UUID collegeId, String slotCode, UUID id);
}

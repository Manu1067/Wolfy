package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusPickupPoint;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusPickupPointRepository extends JpaRepository<CampusPickupPoint, UUID> {
    List<CampusPickupPoint> findAllByCollegeIdOrderByDefaultPointDescNameAsc(UUID collegeId);
    List<CampusPickupPoint> findAllByCollegeIdAndActiveTrueOrderByDefaultPointDescNameAsc(UUID collegeId);
    Optional<CampusPickupPoint> findByIdAndCollegeId(UUID id, UUID collegeId);
    boolean existsByCollegeIdAndNameIgnoreCase(UUID collegeId, String name);
    boolean existsByCollegeIdAndNameIgnoreCaseAndIdNot(UUID collegeId, String name, UUID id);
}

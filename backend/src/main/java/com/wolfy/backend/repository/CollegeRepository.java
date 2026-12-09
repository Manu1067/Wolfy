package com.wolfy.backend.repository;

import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollegeRepository extends JpaRepository<College, UUID> {
    Optional<College> findByCampusCodeIgnoreCase(String campusCode);
    boolean existsByCampusCodeIgnoreCase(String campusCode);
    boolean existsByNameIgnoreCaseAndCityIgnoreCaseAndDeliveryPointIgnoreCase(String name, String city, String deliveryPoint);
    boolean existsByNameIgnoreCaseAndCityIgnoreCaseAndDeliveryPointIgnoreCaseAndIdNot(
            String name, String city, String deliveryPoint, UUID id);
    List<College> findAllByOrderByNameAsc();
    List<College> findAllByOrderBySubmittedAtDescNameAsc();
    long countByOnboardingStatus(CollegeOnboardingStatus status);
}

package com.wolfy.backend.repository;

import com.wolfy.backend.domain.College;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollegeRepository extends JpaRepository<College, UUID> {
    Optional<College> findByCampusCodeIgnoreCase(String campusCode);
    boolean existsByCampusCodeIgnoreCase(String campusCode);
    List<College> findAllByOrderByNameAsc();
}

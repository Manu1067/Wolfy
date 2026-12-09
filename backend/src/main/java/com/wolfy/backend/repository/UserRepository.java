package com.wolfy.backend.repository;

import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, UUID> {
    @EntityGraph(attributePaths = "college")
    Optional<User> findByEmailIgnoreCase(String email);

    @EntityGraph(attributePaths = "college")
    Optional<User> findWithCollegeById(UUID id);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByCollegeIdAndStudentIdCodeIgnoreCase(UUID collegeId, String studentIdCode);

    @EntityGraph(attributePaths = "college")
    List<User> findAllByCollegeIdAndRoleOrderByCreatedAtDesc(UUID collegeId, UserRole role);

    @EntityGraph(attributePaths = "college")
    List<User> findAllByOrderByCreatedAtDesc();

    long countByRole(UserRole role);
}

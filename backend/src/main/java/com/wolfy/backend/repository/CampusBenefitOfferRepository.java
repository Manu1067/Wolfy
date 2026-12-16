package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusBenefitOffer;
import com.wolfy.backend.domain.CampusBenefitStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampusBenefitOfferRepository extends JpaRepository<CampusBenefitOffer, UUID> {

    @EntityGraph(attributePaths = {"targetCollege"})
    Optional<CampusBenefitOffer> findByOfferCodeIgnoreCase(String offerCode);

    @EntityGraph(attributePaths = {"targetCollege"})
    Optional<CampusBenefitOffer> findWithCollegeById(UUID id);

    boolean existsByOfferCodeIgnoreCase(String offerCode);

    boolean existsByOfferCodeIgnoreCaseAndIdNot(String offerCode, UUID id);

    @EntityGraph(attributePaths = {"targetCollege"})
    List<CampusBenefitOffer> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"targetCollege"})
    List<CampusBenefitOffer> findAllByTargetCollegeIdOrderByCreatedAtDesc(UUID collegeId);

    @EntityGraph(attributePaths = {"targetCollege"})
    List<CampusBenefitOffer> findAllByStatusOrderByCreatedAtDesc(CampusBenefitStatus status);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            UPDATE CampusBenefitOffer o
            SET o.currentUsageCount = o.currentUsageCount + 1
            WHERE o.id = :offerId
              AND o.status = 'ACTIVE'
              AND (o.totalUsageLimit IS NULL OR o.currentUsageCount < o.totalUsageLimit)
            """)
    int tryIncrementUsage(@Param("offerId") UUID offerId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("""
            UPDATE CampusBenefitOffer o
            SET o.currentUsageCount = CASE WHEN o.currentUsageCount > 0 THEN o.currentUsageCount - 1 ELSE 0 END
            WHERE o.id = :offerId
            """)
    int decrementUsage(@Param("offerId") UUID offerId);
}

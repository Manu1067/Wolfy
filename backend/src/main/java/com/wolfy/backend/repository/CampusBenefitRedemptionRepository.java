package com.wolfy.backend.repository;

import com.wolfy.backend.domain.BenefitRedemptionStatus;
import com.wolfy.backend.domain.CampusBenefitRedemption;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CampusBenefitRedemptionRepository extends JpaRepository<CampusBenefitRedemption, UUID> {

    @EntityGraph(attributePaths = {"offer", "order"})
    List<CampusBenefitRedemption> findAllByStudentIdOrderByCreatedAtDesc(UUID studentId);

    @EntityGraph(attributePaths = {"offer", "order"})
    List<CampusBenefitRedemption> findAllByCollegeIdOrderByCreatedAtDesc(UUID collegeId);

    long countByOfferIdAndStudentIdAndRedemptionStatus(
            UUID offerId, UUID studentId, BenefitRedemptionStatus redemptionStatus);

    long countByOfferIdAndRedemptionStatus(UUID offerId, BenefitRedemptionStatus redemptionStatus);

    Optional<CampusBenefitRedemption> findByOrderIdAndRedemptionStatus(
            UUID orderId, BenefitRedemptionStatus redemptionStatus);
}

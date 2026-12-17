package com.wolfy.backend.repository;

import com.wolfy.backend.domain.CampusPickupQrToken;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CampusPickupQrTokenRepository extends JpaRepository<CampusPickupQrToken, UUID> {

    @EntityGraph(attributePaths = {"order", "college", "pickupPoint", "student"})
    Optional<CampusPickupQrToken> findByTokenHash(String tokenHash);

    @EntityGraph(attributePaths = {"order", "pickupPoint"})
    Optional<CampusPickupQrToken> findTopByOrderIdAndUsedAtIsNullAndRevokedAtIsNullOrderByCreatedAtDesc(UUID orderId);

    long countByOrderId(UUID orderId);

    @EntityGraph(attributePaths = {"order", "pickupPoint", "student"})
    List<CampusPickupQrToken> findTop50ByCollegeIdAndUsedAtIsNotNullOrderByUsedAtDesc(UUID collegeId);

    @Modifying
    @Query("""
            UPDATE CampusPickupQrToken t
            SET t.usedAt = :now, t.usedByAdminId = :adminId
            WHERE t.id = :id AND t.usedAt IS NULL AND t.revokedAt IS NULL AND t.expiresAt > :now
            """)
    int markUsedAtomically(@Param("id") UUID id, @Param("now") Instant now, @Param("adminId") UUID adminId);

    @Modifying
    @Query("""
            UPDATE CampusPickupQrToken t
            SET t.revokedAt = :now
            WHERE t.order.id = :orderId AND t.usedAt IS NULL AND t.revokedAt IS NULL
            """)
    int revokeActiveForOrder(@Param("orderId") UUID orderId, @Param("now") Instant now);
}

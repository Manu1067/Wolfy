package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.NotificationAndQrDtos.PickupVerificationHistoryView;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.StudentPickupQrResponse;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.VerifyPickupQrRequest;
import com.wolfy.backend.api.dto.NotificationAndQrDtos.VerifyPickupQrResponse;
import com.wolfy.backend.config.AuthProperties;
import com.wolfy.backend.domain.CampusOrder;
import com.wolfy.backend.domain.CampusOrderStatus;
import com.wolfy.backend.domain.CampusPickupQrToken;
import com.wolfy.backend.domain.NotificationCategory;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.CampusOrderRepository;
import com.wolfy.backend.repository.CampusPickupQrTokenRepository;
import com.wolfy.backend.security.WolfyPrincipal;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cryptographic single-use QR campus pickup token generation and atomic scan verification.
 * - Stores SHA-256 token_hash for lookup/atomic consumption and AES-256-GCM ciphertext so the
 *   owning student can render the QR without storing plaintext tokens or embedding PII/JWTs.
 * - Marks ONLY the scanned individual order DELIVERED; never marks an entire batch delivered.
 */
@Service
public class CampusPickupQrService {

    private static final String QR_PREFIX = "WOLFY-PICKUP:";
    private static final Duration TOKEN_TTL = Duration.ofHours(6);
    private static final int MAX_REGENERATIONS_PER_ORDER = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final CampusPickupQrTokenRepository qrTokenRepository;
    private final CampusOrderRepository orderRepository;
    private final CampusDeliveryOperationsService operationsService;
    private final CampusNotificationService notificationService;
    private final AuthAuditService auditService;
    private final AuthProperties authProperties;
    private final Clock clock;

    public CampusPickupQrService(
            CampusPickupQrTokenRepository qrTokenRepository,
            CampusOrderRepository orderRepository,
            CampusDeliveryOperationsService operationsService,
            CampusNotificationService notificationService,
            AuthAuditService auditService,
            AuthProperties authProperties,
            Clock clock) {
        this.qrTokenRepository = qrTokenRepository;
        this.orderRepository = orderRepository;
        this.operationsService = operationsService;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.authProperties = authProperties;
        this.clock = clock;
    }

    // -------------------------------------------------------------------------
    // Student Ownership-Protected QR Retrieval & Controlled Regeneration
    // -------------------------------------------------------------------------

    @Transactional
    public StudentPickupQrResponse getOrCreateStudentOrderQr(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = loadStudentOwnedArrivedOrder(principal, orderId);
        Instant now = Instant.now(clock);

        CampusPickupQrToken existing = qrTokenRepository
                .findTopByOrderIdAndUsedAtIsNullAndRevokedAtIsNullOrderByCreatedAtDesc(order.getId())
                .orElse(null);

        if (existing != null && existing.getExpiresAt().isAfter(now)) {
            String rawToken = decryptToken(existing.getEncryptedToken());
            return toStudentResponse(order, existing, rawToken, true);
        }

        if (existing != null) {
            existing.setRevokedAt(now);
            qrTokenRepository.save(existing);
        }

        return issueFreshToken(order, 0);
    }

    @Transactional
    public StudentPickupQrResponse regenerateStudentOrderQr(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = loadStudentOwnedArrivedOrder(principal, orderId);
        Instant now = Instant.now(clock);

        long totalIssued = qrTokenRepository.countByOrderId(order.getId());
        if (totalIssued > MAX_REGENERATIONS_PER_ORDER) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "QR_REGENERATION_LIMIT_REACHED",
                    "Maximum QR regenerations reached for this order. Contact your campus pickup desk.");
        }

        qrTokenRepository.revokeActiveForOrder(order.getId(), now);
        return issueFreshToken(order, (int) totalIssued);
    }

    /**
     * Pre-generates a QR token cleanly when an order reaches AT_PICKUP_POINT.
     */
    @Transactional
    public void ensureTokenForArrivedOrder(CampusOrder order) {
        if (order == null || order.getStatus() != CampusOrderStatus.AT_PICKUP_POINT) {
            return;
        }
        Instant now = Instant.now(clock);
        boolean activeExists = qrTokenRepository
                .findTopByOrderIdAndUsedAtIsNullAndRevokedAtIsNullOrderByCreatedAtDesc(order.getId())
                .map(t -> t.getExpiresAt().isAfter(now))
                .orElse(false);
        if (!activeExists) {
            issueFreshToken(order, (int) qrTokenRepository.countByOrderId(order.getId()));
        }
    }

    // -------------------------------------------------------------------------
    // Authorized College Admin / Operator Single-Use Atomic Scan Verification
    // -------------------------------------------------------------------------

    @Transactional
    public VerifyPickupQrResponse verifyAndCollectOrder(
            WolfyPrincipal principal,
            UUID expectedCollegeId,
            VerifyPickupQrRequest request,
            String ipAddress) {
        if (principal == null || principal.role() != UserRole.COLLEGE_ADMIN || principal.collegeId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "COLLEGE_ADMIN_REQUIRED",
                    "Only authorized college pickup operators can verify campus pickup QR codes");
        }
        if (expectedCollegeId != null && !principal.collegeId().equals(expectedCollegeId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "Operator cannot verify QR tokens belonging to another college");
        }

        String rawToken = normalizeToken(request.token());
        if (rawToken == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_QR_TOKEN", "QR token is malformed or empty");
        }
        String hash = sha256Hex(rawToken);

        CampusPickupQrToken token = qrTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVALID_QR_TOKEN",
                        "Invalid pickup QR token: no matching active campus order found"));

        if (!token.getCollege().getId().equals(principal.collegeId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CROSS_COLLEGE_ACCESS_DENIED",
                    "This pickup QR belongs to a different college campus");
        }
        if (request.expectedPickupPointId() != null
                && !token.getPickupPoint().getId().equals(request.expectedPickupPointId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PICKUP_POINT_MISMATCH",
                    "This QR token is assigned to pickup point: " + token.getPickupPoint().getName());
        }
        if (token.getRevokedAt() != null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "QR_TOKEN_REVOKED",
                    "This QR code was replaced by a newer code. Ask the student to refresh their QR pass.");
        }
        if (token.getUsedAt() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "QR_TOKEN_ALREADY_USED",
                    "Order " + token.getOrder().getOrderNumber() + " was already collected with this QR code.");
        }

        Instant now = Instant.now(clock);
        if (!token.getExpiresAt().isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "QR_TOKEN_EXPIRED",
                    "This pickup QR code has expired. Ask the student to tap Regenerate QR.");
        }

        CampusOrder order = orderRepository.findWithDetailsById(token.getOrder().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order not found"));

        if (order.getStatus() == CampusOrderStatus.DELIVERED) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_COLLECTED",
                    "Order " + order.getOrderNumber() + " is already marked DELIVERED.");
        }
        if (order.getStatus() != CampusOrderStatus.AT_PICKUP_POINT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORDER_NOT_AT_PICKUP_POINT",
                    "Order " + order.getOrderNumber() + " cannot be collected in status " + order.getStatus());
        }

        int consumed = qrTokenRepository.markUsedAtomically(token.getId(), now, principal.userId());
        if (consumed == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "QR_TOKEN_ALREADY_USED",
                    "QR code was already consumed or expired concurrently.");
        }

        // Collect ONLY this individual order (never completes the batch automatically!)
        order.setStatus(CampusOrderStatus.DELIVERED);
        order.setCollectedAt(now);
        order.setCollectedByAdminId(principal.userId());
        CampusOrder saved = orderRepository.saveAndFlush(order);

        String note = request.note() != null && !request.note().isBlank()
                ? request.note().trim()
                : "Verified via single-use QR token at " + token.getPickupPoint().getName();
        operationsService.recordOrderHistory(
                saved,
                principal.userId(),
                principal.email(),
                principal.role().name(),
                CampusOrderStatus.AT_PICKUP_POINT,
                CampusOrderStatus.DELIVERED,
                "Collected / delivered (QR verified)",
                note
        );

        auditService.record(
                principal.userId(),
                "CAMPUS_QR_PICKUP_VERIFIED",
                principal.email(),
                ipAddress,
                "College=" + saved.getCollege().getId() + ", order=" + saved.getOrderNumber()
                        + ", pickup=" + token.getPickupPoint().getName()
        );

        notificationService.notifyOrderLifecycle(saved, NotificationCategory.ORDER_COLLECTED, "QR:" + token.getId(), note);

        return new VerifyPickupQrResponse(
                true,
                saved.getId(),
                saved.getOrderNumber(),
                saved.getStatus(),
                saved.getStudent().getDisplayName(),
                token.getPickupPoint().getId(),
                token.getPickupPoint().getName(),
                now,
                "Verified! Individual order " + saved.getOrderNumber() + " marked DELIVERED."
        );
    }

    @Transactional(readOnly = true)
    public List<PickupVerificationHistoryView> listCollegePickupHistory(UUID collegeId) {
        return qrTokenRepository.findTop50ByCollegeIdAndUsedAtIsNotNullOrderByUsedAtDesc(collegeId)
                .stream()
                .map(PickupVerificationHistoryView::from)
                .toList();
    }

    // -------------------------------------------------------------------------
    // Internal Crypto & Validation Helpers
    // -------------------------------------------------------------------------

    private CampusOrder loadStudentOwnedArrivedOrder(WolfyPrincipal principal, UUID orderId) {
        CampusOrder order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order was not found"));
        if (!order.getStudent().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Students can only access pickup QR codes for their own orders");
        }
        if (order.getStatus() != CampusOrderStatus.AT_PICKUP_POINT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "QR_ONLY_AVAILABLE_AT_PICKUP",
                    "Pickup QR code becomes available once your order reaches AT_PICKUP_POINT (current status: "
                            + order.getStatus() + ")");
        }
        return order;
    }

    private StudentPickupQrResponse issueFreshToken(CampusOrder order, int regenCount) {
        byte[] randomBytes = new byte[24];
        SECURE_RANDOM.nextBytes(randomBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
        String hash = sha256Hex(rawToken);
        String encrypted = encryptToken(rawToken);
        Instant expiresAt = Instant.now(clock).plus(TOKEN_TTL);

        CampusPickupQrToken token = new CampusPickupQrToken();
        token.setOrder(order);
        token.setCollege(order.getCollege());
        token.setPickupPoint(order.getPickupPoint());
        token.setStudent(order.getStudent());
        token.setTokenHash(hash);
        token.setEncryptedToken(encrypted);
        token.setExpiresAt(expiresAt);
        token.setRegenerationCount(regenCount);
        CampusPickupQrToken saved = qrTokenRepository.saveAndFlush(token);

        return toStudentResponse(order, saved, rawToken, true);
    }

    private StudentPickupQrResponse toStudentResponse(
            CampusOrder order, CampusPickupQrToken token, String rawToken, boolean active) {
        return new StudentPickupQrResponse(
                token.getId(),
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPickupPoint().getId(),
                order.getPickupPoint().getName(),
                QR_PREFIX + rawToken,
                rawToken,
                token.getExpiresAt(),
                token.getUsedAt(),
                active,
                token.getRegenerationCount()
        );
    }

    private String normalizeToken(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String t = raw.trim();
        if (t.startsWith(QR_PREFIX)) {
            t = t.substring(QR_PREFIX.length()).trim();
        }
        return t.isBlank() ? null : t;
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }

    private SecretKey deriveAesKey() {
        try {
            String seed = authProperties.getJwt().getSecret();
            if (seed == null || seed.isBlank()) {
                seed = "wolfy-qr-fallback-local-key";
            }
            byte[] keyBytes = MessageDigest.getInstance("SHA-256")
                    .digest(("qr:" + seed).getBytes(StandardCharsets.UTF_8));
            return new SecretKeySpec(keyBytes, "AES");
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to derive QR encryption key", ex);
        }
    }

    private String encryptToken(String raw) {
        try {
            byte[] iv = new byte[12];
            SECURE_RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, deriveAesKey(), new GCMParameterSpec(128, iv));
            byte[] ciphertext = cipher.doFinal(raw.getBytes(StandardCharsets.UTF_8));
            ByteBuffer buf = ByteBuffer.allocate(iv.length + ciphertext.length);
            buf.put(iv);
            buf.put(ciphertext);
            return Base64.getEncoder().encodeToString(buf.array());
        } catch (Exception ex) {
            throw new IllegalStateException("QR encryption failed", ex);
        }
    }

    private String decryptToken(String encoded) {
        try {
            byte[] all = Base64.getDecoder().decode(encoded);
            ByteBuffer buf = ByteBuffer.wrap(all);
            byte[] iv = new byte[12];
            buf.get(iv);
            byte[] ciphertext = new byte[buf.remaining()];
            buf.get(ciphertext);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, deriveAesKey(), new GCMParameterSpec(128, iv));
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("QR decryption failed", ex);
        }
    }
}

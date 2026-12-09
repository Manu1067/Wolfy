package com.wolfy.backend.security;

import com.wolfy.backend.config.AuthProperties;
import com.wolfy.backend.domain.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private final AuthProperties authProperties;
    private final SecretKey signingKey;

    public JwtService(AuthProperties authProperties) {
        this.authProperties = authProperties;
        this.signingKey = initializeKey(authProperties.getJwt().getSecret());
    }

    private SecretKey initializeKey(String configuredSecret) {
        if (configuredSecret == null || configuredSecret.isBlank()) {
            log.warn("JWT_SECRET environment variable is not set; using an ephemeral per-boot signing key. Set JWT_SECRET in production.");
            byte[] randomKey = new byte[32];
            new SecureRandom().nextBytes(randomKey);
            return Keys.hmacShaKeyFor(randomKey);
        }
        byte[] keyBytes = configuredSecret.trim().getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes for HS256 signing");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    public String issueAccessToken(User user, UUID sessionId) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(authProperties.getJwt().getAccessTokenTtlMinutes(), ChronoUnit.MINUTES);

        var builder = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(authProperties.getJwt().getIssuer())
                .subject(user.getId().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .claim("email", user.getEmail())
                .claim("role", user.getRole().name())
                .claim("status", user.getAccountStatus().name())
                .claim("sid", sessionId.toString());

        if (user.getCollege() != null) {
            builder.claim("collegeId", user.getCollege().getId().toString());
        }

        return builder.signWith(signingKey).compact();
    }

    public ParsedAccessToken parseAndValidate(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .requireIssuer(authProperties.getJwt().getIssuer())
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            UUID userId = UUID.fromString(claims.getSubject());
            UUID sessionId = UUID.fromString(claims.get("sid", String.class));
            String email = claims.get("email", String.class);
            String role = claims.get("role", String.class);
            return new ParsedAccessToken(userId, sessionId, email, role);
        } catch (JwtException | IllegalArgumentException exception) {
            return null;
        }
    }

    public long getAccessTokenTtlSeconds() {
        return authProperties.getJwt().getAccessTokenTtlMinutes() * 60L;
    }

    public record ParsedAccessToken(UUID userId, UUID sessionId, String email, String role) {
    }
}

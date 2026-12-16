package com.wolfy.backend.foxy;

import com.wolfy.backend.config.GeminiProperties;
import com.wolfy.backend.exception.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * Per-student sliding-window rate limiter protecting Foxy AI and backend Gemini quota.
 */
@Component
public class FoxyRateLimiter {

    private final ConcurrentHashMap<UUID, Deque<Instant>> windows = new ConcurrentHashMap<>();
    private final GeminiProperties properties;
    private final Clock clock;

    public FoxyRateLimiter(GeminiProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public void checkAndConsume(UUID userId) {
        int limit = Math.max(1, properties.getRateLimitPerMinute());
        Instant now = Instant.now(clock);
        Instant cutoff = now.minusSeconds(60);

        Deque<Instant> timestamps = windows.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= limit) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "FOXY_RATE_LIMIT_EXCEEDED",
                        "You have sent too many questions to Foxy in a short period. Please wait a minute before trying again.");
            }
            timestamps.addLast(now);
        }
    }
}

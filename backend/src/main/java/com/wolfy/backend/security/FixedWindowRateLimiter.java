package com.wolfy.backend.security;

import java.util.concurrent.ConcurrentHashMap;

/** Small in-memory fixed-window limiter. Counters reset on restart and are per application instance. */
public class FixedWindowRateLimiter {

    private record Window(long startMs, int count) {
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    /** Returns 0 when the request is allowed, otherwise the number of seconds until the window resets. */
    public long tryAcquire(String key, int limit, long windowMs, long nowMs) {
        long[] retryAfter = {0};
        windows.compute(key, (k, w) -> {
            if (w == null || nowMs - w.startMs() >= windowMs) {
                return new Window(nowMs, 1);
            }
            if (w.count() >= limit) {
                retryAfter[0] = Math.max(1, (w.startMs() + windowMs - nowMs + 999) / 1000);
                return w;
            }
            return new Window(w.startMs(), w.count() + 1);
        });
        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(e -> nowMs - e.getValue().startMs() >= windowMs);
        }
        return retryAfter[0];
    }
}

package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.wolfy.backend.security.FixedWindowRateLimiter;
import org.junit.jupiter.api.Test;

class FixedWindowRateLimiterTests {

    @Test
    void blocksAfterLimitAndResetsAfterWindow() {
        FixedWindowRateLimiter limiter = new FixedWindowRateLimiter();
        for (int i = 0; i < 3; i++) {
            assertThat(limiter.tryAcquire("ip|login", 3, 60_000, 1_000)).isZero();
        }
        assertThat(limiter.tryAcquire("ip|login", 3, 60_000, 2_000)).isPositive();
        assertThat(limiter.tryAcquire("other|login", 3, 60_000, 2_000)).isZero();
        assertThat(limiter.tryAcquire("ip|login", 3, 60_000, 62_000)).isZero();
    }
}

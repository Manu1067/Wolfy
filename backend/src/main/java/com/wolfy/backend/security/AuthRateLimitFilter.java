package com.wolfy.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Limits repeated POSTs to sensitive authentication endpoints per client IP.
 * Set RATE_LIMIT_ENABLED=false to disable (tests). Behind a proxy, set FORWARD_HEADERS_STRATEGY=framework
 * so the real client IP is used instead of the proxy's.
 */
@Component
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000;
    /** Requests allowed per IP per minute. */
    private static final Map<String, Integer> LIMITS = Map.of(
            "/api/v1/auth/login", 10,
            "/api/v1/auth/register/student", 5,
            "/api/v1/auth/register/college-admin", 5,
            "/api/v1/auth/forgot-password", 5,
            "/api/v1/auth/reset-password", 5,
            "/api/v1/auth/resend-verification", 5,
            "/api/v1/auth/verify-email", 10);

    private final FixedWindowRateLimiter limiter = new FixedWindowRateLimiter();
    private final boolean enabled;

    public AuthRateLimitFilter(@Value("${wolfy.ratelimit.enabled:true}") boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !enabled || !"POST".equalsIgnoreCase(request.getMethod()) || !LIMITS.containsKey(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        long retryAfter = limiter.tryAcquire(
                request.getRemoteAddr() + "|" + path, LIMITS.get(path), WINDOW_MS, System.currentTimeMillis());
        if (retryAfter > 0) {
            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(retryAfter));
            response.setContentType("application/json");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write("{\"code\":\"RATE_LIMITED\",\"message\":\"Too many attempts. Please wait "
                    + retryAfter + " seconds and try again.\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}

package com.wolfy.backend.security;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserSession;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.repository.UserSessionRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final UserSessionRepository userSessionRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            UserSessionRepository userSessionRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.userSessionRepository = userSessionRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7).trim();
        JwtService.ParsedAccessToken parsed = jwtService.parseAndValidate(token);
        if (parsed == null) {
            filterChain.doFilter(request, response);
            return;
        }

        UserSession session = userSessionRepository.findWithUserById(parsed.sessionId()).orElse(null);
        if (session == null || !session.getUser().getId().equals(parsed.userId()) || !session.isActive(Instant.now())) {
            filterChain.doFilter(request, response);
            return;
        }

        User user = userRepository.findWithCollegeById(parsed.userId()).orElse(null);
        if (user == null || user.getAccountStatus() != AccountStatus.ACTIVE || !user.isEmailVerified()) {
            filterChain.doFilter(request, response);
            return;
        }

        WolfyPrincipal principal = new WolfyPrincipal(
                user.getId(),
                user.getEmail(),
                user.getRole(),
                user.getCollege() != null ? user.getCollege().getId() : null,
                user.getAccountStatus(),
                user.isEmailVerified(),
                session.getId()
        );

        var authority = new SimpleGrantedAuthority("ROLE_" + user.getRole().name());
        var authentication = new UsernamePasswordAuthenticationToken(principal, null, List.of(authority));
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        filterChain.doFilter(request, response);
    }
}

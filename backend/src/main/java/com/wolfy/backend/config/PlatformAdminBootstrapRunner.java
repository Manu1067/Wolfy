package com.wolfy.backend.config;

import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.repository.UserRepository;
import java.time.Instant;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class PlatformAdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(PlatformAdminBootstrapRunner.class);

    private final AuthProperties authProperties;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public PlatformAdminBootstrapRunner(
            AuthProperties authProperties,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.authProperties = authProperties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        String email = authProperties.getPlatformAdmin().getBootstrapEmail();
        String password = authProperties.getPlatformAdmin().getBootstrapPassword();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return;
        }

        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            return;
        }

        User admin = new User();
        admin.setEmail(normalizedEmail);
        admin.setDisplayName(authProperties.getPlatformAdmin().getBootstrapName());
        admin.setRole(UserRole.PLATFORM_ADMIN);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setAccountStatus(AccountStatus.ACTIVE);
        admin.setEmailVerified(true);
        admin.setEmailVerifiedAt(Instant.now());
        admin.setCollegeVerified(true);
        admin.setAdminDesignation("Platform Administrator");
        userRepository.save(admin);

        log.info("Bootstrapped PLATFORM_ADMIN account from environment configuration: {}", normalizedEmail);
    }
}

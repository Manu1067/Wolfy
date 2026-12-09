package com.wolfy.backend.service;

import com.wolfy.backend.api.dto.AuthResponses.ActionMessageResponse;
import com.wolfy.backend.api.dto.AuthResponses.AuthTokenResponse;
import com.wolfy.backend.api.dto.AuthResponses.RegistrationResponse;
import com.wolfy.backend.api.dto.AuthResponses.SessionView;
import com.wolfy.backend.api.dto.AuthResponses.UserProfile;
import com.wolfy.backend.api.dto.CollegeAdminRegisterRequest;
import com.wolfy.backend.api.dto.EmailOnlyRequest;
import com.wolfy.backend.api.dto.LoginRequest;
import com.wolfy.backend.api.dto.RefreshTokenRequest;
import com.wolfy.backend.api.dto.ResetPasswordRequest;
import com.wolfy.backend.api.dto.StudentRegisterRequest;
import com.wolfy.backend.api.dto.VerifyEmailRequest;
import com.wolfy.backend.config.AuthProperties;
import com.wolfy.backend.domain.AccountStatus;
import com.wolfy.backend.domain.AuthTokenType;
import com.wolfy.backend.domain.AuthVerificationToken;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.CollegeOnboardingStatus;
import com.wolfy.backend.domain.CollegeServiceabilityStatus;
import com.wolfy.backend.domain.User;
import com.wolfy.backend.domain.UserRole;
import com.wolfy.backend.domain.UserSession;
import com.wolfy.backend.exception.ApiException;
import com.wolfy.backend.repository.AuthVerificationTokenRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.UserRepository;
import com.wolfy.backend.repository.UserSessionRepository;
import com.wolfy.backend.security.JwtService;
import com.wolfy.backend.security.TokenHashUtil;
import com.wolfy.backend.security.WolfyPrincipal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final CollegeRepository collegeRepository;
    private final UserSessionRepository userSessionRepository;
    private final AuthVerificationTokenRepository verificationTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthProperties authProperties;
    private final EmailDeliveryService emailDeliveryService;
    private final AuthAuditService auditService;

    public AuthService(
            UserRepository userRepository,
            CollegeRepository collegeRepository,
            UserSessionRepository userSessionRepository,
            AuthVerificationTokenRepository verificationTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuthProperties authProperties,
            EmailDeliveryService emailDeliveryService,
            AuthAuditService auditService) {
        this.userRepository = userRepository;
        this.collegeRepository = collegeRepository;
        this.userSessionRepository = userSessionRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.authProperties = authProperties;
        this.emailDeliveryService = emailDeliveryService;
        this.auditService = auditService;
    }

    @Transactional
    public RegistrationResponse registerStudent(StudentRegisterRequest request, ClientMetadata meta) {
        String email = normalizeEmail(request.email());
        validatePasswordStrength(request.password());

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }

        College college = collegeRepository.findById(request.collegeId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COLLEGE_NOT_FOUND", "Selected college was not found"));

        String studentId = request.studentIdCode().trim();
        if (userRepository.existsByCollegeIdAndStudentIdCodeIgnoreCase(college.getId(), studentId)) {
            throw new ApiException(HttpStatus.CONFLICT, "STUDENT_ID_ALREADY_EXISTS", "This student ID is already registered for the selected college");
        }

        User student = new User();
        student.setEmail(email);
        student.setDisplayName(request.fullName().trim());
        student.setRole(UserRole.STUDENT);
        student.setCollege(college);
        student.setStudentIdCode(studentId);
        student.setPhoneNumber(request.phoneNumber().trim());
        student.setPasswordHash(passwordEncoder.encode(request.password()));
        student.setAccountStatus(AccountStatus.PENDING_VERIFICATION);
        student.setEmailVerified(false);
        student.setCollegeVerified(false);
        student = userRepository.save(student);

        String rawToken = issueToken(student, AuthTokenType.EMAIL_VERIFICATION, authProperties.getVerificationTokenTtlHours(), ChronoUnit.HOURS);
        EmailDeliveryService.DeliveryOutcome outcome = emailDeliveryService.sendVerificationEmail(student.getEmail(), student.getDisplayName(), rawToken);
        auditService.record(student.getId(), "STUDENT_REGISTERED", student.getEmail(), meta.ipAddress(), "Campus=" + college.getCampusCode());

        String message = outcome.configured()
                ? "Student account created. Please check your email to verify your account before signing in."
                : "Student account created. Email verification is pending; SMTP email delivery is not yet configured on this server.";

        return new RegistrationResponse(UserProfile.from(student), true, outcome.configured(), outcome.status(), message);
    }

    @Transactional
    public RegistrationResponse registerCollegeAdmin(CollegeAdminRegisterRequest request, ClientMetadata meta) {
        String email = normalizeEmail(request.officialEmail());
        validatePasswordStrength(request.password());

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }

        String campusCode = request.campusCode().trim().toUpperCase(Locale.ROOT);
        if (collegeRepository.existsByCampusCodeIgnoreCase(campusCode)) {
            throw new ApiException(HttpStatus.CONFLICT, "CAMPUS_CODE_ALREADY_EXISTS", "A college with this campus code is already registered");
        }

        College college = new College();
        college.setName(request.collegeName().trim());
        college.setCampusCode(campusCode);
        college.setCity(request.city().trim());
        college.setState(request.state().trim());
        college.setDeliveryPoint(request.deliveryPoint().trim());
        college.setOfficialEmailDomain(normalizeOptional(request.officialEmailDomain()));
        college.setContactEmail(email);
        college.setContactPhone(request.phoneNumber().trim());
        college.setOnboardingStatus(CollegeOnboardingStatus.PENDING_REVIEW);
        college.setServiceabilityStatus(CollegeServiceabilityStatus.UNSERVICED);
        college = collegeRepository.save(college);

        User admin = new User();
        admin.setEmail(email);
        admin.setDisplayName(request.name().trim());
        admin.setRole(UserRole.COLLEGE_ADMIN);
        admin.setCollege(college);
        admin.setPhoneNumber(request.phoneNumber().trim());
        admin.setAdminDesignation(normalizeOptional(request.designation()) != null ? request.designation().trim() : "College Administrator");
        admin.setPasswordHash(passwordEncoder.encode(request.password()));
        admin.setAccountStatus(AccountStatus.PENDING_VERIFICATION);
        admin.setEmailVerified(false);
        admin.setCollegeVerified(false);
        admin = userRepository.save(admin);

        String rawToken = issueToken(admin, AuthTokenType.EMAIL_VERIFICATION, authProperties.getVerificationTokenTtlHours(), ChronoUnit.HOURS);
        EmailDeliveryService.DeliveryOutcome outcome = emailDeliveryService.sendVerificationEmail(admin.getEmail(), admin.getDisplayName(), rawToken);
        auditService.record(admin.getId(), "COLLEGE_ADMIN_REGISTERED", admin.getEmail(), meta.ipAddress(), "Campus=" + college.getCampusCode());

        String message = outcome.configured()
                ? "College administrator account and campus onboarding request created. Verify your official email to activate login."
                : "College administrator account and campus onboarding request created. SMTP email delivery is not yet configured on this server.";

        return new RegistrationResponse(UserProfile.from(admin), true, outcome.configured(), outcome.status(), message);
    }

    @Transactional
    public ActionMessageResponse verifyEmail(VerifyEmailRequest request, ClientMetadata meta) {
        String tokenHash = TokenHashUtil.sha256Hex(request.token().trim());
        AuthVerificationToken token = verificationTokenRepository
                .findByTokenHashAndTokenType(tokenHash, AuthTokenType.EMAIL_VERIFICATION)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION_TOKEN", "Email verification token is invalid"));

        Instant now = Instant.now();
        if (!token.isValid(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_VERIFICATION_TOKEN", "Email verification token has expired or already been used");
        }

        User user = token.getUser();
        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "This account has been suspended");
        }

        token.setConsumedAt(now);
        verificationTokenRepository.save(token);

        user.setEmailVerified(true);
        user.setEmailVerifiedAt(now);
        if (user.getAccountStatus() == AccountStatus.PENDING_VERIFICATION) {
            user.setAccountStatus(AccountStatus.ACTIVE);
        }
        userRepository.save(user);

        auditService.record(user.getId(), "EMAIL_VERIFIED", user.getEmail(), meta.ipAddress(), "Role=" + user.getRole());
        return ActionMessageResponse.simple("Email address verified successfully. You can now sign in.");
    }

    @Transactional
    public ActionMessageResponse resendVerification(EmailOnlyRequest request, ClientMetadata meta) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null || user.isEmailVerified() || user.getAccountStatus() == AccountStatus.SUSPENDED) {
            return new ActionMessageResponse(
                    "If an unverified account exists for this email, a verification link has been processed.",
                    emailDeliveryService.isConfigured(),
                    emailDeliveryService.isConfigured() ? "PROCESSED" : "SMTP_NOT_CONFIGURED");
        }

        invalidateUnconsumedTokens(user.getId(), AuthTokenType.EMAIL_VERIFICATION);
        String rawToken = issueToken(user, AuthTokenType.EMAIL_VERIFICATION, authProperties.getVerificationTokenTtlHours(), ChronoUnit.HOURS);
        EmailDeliveryService.DeliveryOutcome outcome = emailDeliveryService.sendVerificationEmail(user.getEmail(), user.getDisplayName(), rawToken);
        auditService.record(user.getId(), "VERIFICATION_RESENT", user.getEmail(), meta.ipAddress(), "Delivery=" + outcome.status());

        return new ActionMessageResponse(
                "If an unverified account exists for this email, a verification link has been processed.",
                outcome.configured(),
                outcome.status());
    }

    @Transactional
    public AuthTokenResponse login(LoginRequest request, ClientMetadata meta) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditService.record(user != null ? user.getId() : null, "LOGIN_FAILED", email, meta.ipAddress(), "Invalid credentials");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password");
        }

        enforceAccountLoginEligibility(user);

        Instant now = Instant.now();
        String rawRefreshToken = TokenHashUtil.generateOpaqueToken();
        UserSession session = new UserSession();
        session.setUser(user);
        session.setRefreshTokenHash(TokenHashUtil.sha256Hex(rawRefreshToken));
        session.setTokenFamilyId(UUID.randomUUID());
        session.setDeviceLabel(meta.deviceLabel());
        session.setUserAgent(meta.userAgent());
        session.setIpAddress(meta.ipAddress());
        session.setLastUsedAt(now);
        session.setExpiresAt(now.plus(authProperties.getJwt().getRefreshTokenTtlDays(), ChronoUnit.DAYS));
        session = userSessionRepository.save(session);

        user.setLastLoginAt(now);
        userRepository.save(user);

        String accessToken = jwtService.issueAccessToken(user, session.getId());
        auditService.record(user.getId(), "LOGIN_SUCCESS", user.getEmail(), meta.ipAddress(), "Session=" + session.getId());

        return new AuthTokenResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtService.getAccessTokenTtlSeconds(),
                session.getId(),
                UserProfile.from(user)
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthTokenResponse refresh(RefreshTokenRequest request, ClientMetadata meta) {
        String incomingHash = TokenHashUtil.sha256Hex(request.refreshToken().trim());
        UserSession currentSession = userSessionRepository.findByRefreshTokenHash(incomingHash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid"));

        Instant now = Instant.now();
        User user = currentSession.getUser();

        if (currentSession.getRevokedAt() != null) {
            if ("ROTATED".equals(currentSession.getRevocationReason())) {
                revokeTokenFamily(currentSession.getTokenFamilyId(), now, "REUSE_DETECTED");
                auditService.record(user.getId(), "REFRESH_REUSE_DETECTED", user.getEmail(), meta.ipAddress(),
                        "Family=" + currentSession.getTokenFamilyId());
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_REVOKED", "Refresh token has been revoked; please sign in again");
        }

        if (!currentSession.getExpiresAt().isAfter(now)) {
            currentSession.setRevokedAt(now);
            currentSession.setRevocationReason("EXPIRED");
            userSessionRepository.save(currentSession);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REFRESH_TOKEN_EXPIRED", "Refresh token has expired; please sign in again");
        }

        enforceAccountLoginEligibility(user);

        currentSession.setRevokedAt(now);
        currentSession.setRevocationReason("ROTATED");
        userSessionRepository.save(currentSession);

        String newRawRefreshToken = TokenHashUtil.generateOpaqueToken();
        UserSession nextSession = new UserSession();
        nextSession.setUser(user);
        nextSession.setRefreshTokenHash(TokenHashUtil.sha256Hex(newRawRefreshToken));
        nextSession.setTokenFamilyId(currentSession.getTokenFamilyId());
        nextSession.setDeviceLabel(meta.deviceLabel() != null ? meta.deviceLabel() : currentSession.getDeviceLabel());
        nextSession.setUserAgent(meta.userAgent() != null ? meta.userAgent() : currentSession.getUserAgent());
        nextSession.setIpAddress(meta.ipAddress());
        nextSession.setLastUsedAt(now);
        nextSession.setExpiresAt(now.plus(authProperties.getJwt().getRefreshTokenTtlDays(), ChronoUnit.DAYS));
        nextSession = userSessionRepository.save(nextSession);

        String accessToken = jwtService.issueAccessToken(user, nextSession.getId());
        auditService.record(user.getId(), "TOKEN_REFRESHED", user.getEmail(), meta.ipAddress(), "Session=" + nextSession.getId());

        return new AuthTokenResponse(
                accessToken,
                newRawRefreshToken,
                "Bearer",
                jwtService.getAccessTokenTtlSeconds(),
                nextSession.getId(),
                UserProfile.from(user)
        );
    }

    @Transactional
    public ActionMessageResponse logout(WolfyPrincipal principal, ClientMetadata meta) {
        UserSession session = userSessionRepository.findById(principal.sessionId()).orElse(null);
        if (session != null && session.getRevokedAt() == null) {
            session.setRevokedAt(Instant.now());
            session.setRevocationReason("LOGOUT");
            userSessionRepository.save(session);
        }
        auditService.record(principal.userId(), "LOGOUT", principal.email(), meta.ipAddress(), "Session=" + principal.sessionId());
        return ActionMessageResponse.simple("Signed out successfully");
    }

    @Transactional
    public ActionMessageResponse logoutAll(WolfyPrincipal principal, ClientMetadata meta) {
        revokeAllUserSessions(principal.userId(), Instant.now(), "LOGOUT_ALL");
        auditService.record(principal.userId(), "LOGOUT_ALL", principal.email(), meta.ipAddress(), "All sessions revoked");
        return ActionMessageResponse.simple("All active sessions have been signed out");
    }

    @Transactional(readOnly = true)
    public List<SessionView> listSessions(WolfyPrincipal principal) {
        Instant now = Instant.now();
        return userSessionRepository
                .findAllByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByLastUsedAtDesc(principal.userId(), now)
                .stream()
                .map(session -> new SessionView(
                        session.getId(),
                        session.getDeviceLabel(),
                        session.getUserAgent(),
                        session.getIpAddress(),
                        session.getCreatedAt(),
                        session.getLastUsedAt(),
                        session.getExpiresAt(),
                        session.getId().equals(principal.sessionId())
                ))
                .toList();
    }

    @Transactional
    public ActionMessageResponse revokeSession(WolfyPrincipal principal, UUID sessionId, ClientMetadata meta) {
        UserSession session = userSessionRepository.findWithUserById(sessionId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Session was not found"));

        if (!session.getUser().getId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "You can only revoke your own sessions");
        }

        if (session.getRevokedAt() == null) {
            session.setRevokedAt(Instant.now());
            session.setRevocationReason("USER_REVOKED");
            userSessionRepository.save(session);
        }
        auditService.record(principal.userId(), "SESSION_REVOKED", principal.email(), meta.ipAddress(), "RevokedSession=" + sessionId);
        return ActionMessageResponse.simple("Session revoked");
    }

    @Transactional(readOnly = true)
    public UserProfile getCurrentUser(WolfyPrincipal principal) {
        User user = userRepository.findWithCollegeById(principal.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User was not found"));
        return UserProfile.from(user);
    }

    @Transactional
    public ActionMessageResponse forgotPassword(EmailOnlyRequest request, ClientMetadata meta) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email).orElse(null);

        if (user == null || user.getAccountStatus() == AccountStatus.SUSPENDED) {
            return new ActionMessageResponse(
                    "If an account exists for this email, password reset instructions have been processed.",
                    emailDeliveryService.isConfigured(),
                    emailDeliveryService.isConfigured() ? "PROCESSED" : "SMTP_NOT_CONFIGURED");
        }

        invalidateUnconsumedTokens(user.getId(), AuthTokenType.PASSWORD_RESET);
        String rawToken = issueToken(user, AuthTokenType.PASSWORD_RESET, authProperties.getPasswordResetTokenTtlMinutes(), ChronoUnit.MINUTES);
        EmailDeliveryService.DeliveryOutcome outcome = emailDeliveryService.sendPasswordResetEmail(user.getEmail(), user.getDisplayName(), rawToken);
        auditService.record(user.getId(), "PASSWORD_RESET_REQUESTED", user.getEmail(), meta.ipAddress(), "Delivery=" + outcome.status());

        return new ActionMessageResponse(
                "If an account exists for this email, password reset instructions have been processed.",
                outcome.configured(),
                outcome.status());
    }

    @Transactional
    public ActionMessageResponse resetPassword(ResetPasswordRequest request, ClientMetadata meta) {
        validatePasswordStrength(request.newPassword());

        String tokenHash = TokenHashUtil.sha256Hex(request.token().trim());
        AuthVerificationToken token = verificationTokenRepository
                .findByTokenHashAndTokenType(tokenHash, AuthTokenType.PASSWORD_RESET)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN", "Password reset token is invalid"));

        Instant now = Instant.now();
        if (!token.isValid(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EXPIRED_RESET_TOKEN", "Password reset token has expired or already been used");
        }

        User user = token.getUser();
        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "This account has been suspended");
        }

        token.setConsumedAt(now);
        verificationTokenRepository.save(token);

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);

        revokeAllUserSessions(user.getId(), now, "PASSWORD_RESET");
        auditService.record(user.getId(), "PASSWORD_RESET_COMPLETED", user.getEmail(), meta.ipAddress(), "All active sessions revoked");

        return ActionMessageResponse.simple("Password has been reset successfully. Please sign in with your new password.");
    }

    private void enforceAccountLoginEligibility(User user) {
        if (user.getAccountStatus() == AccountStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_SUSPENDED", "Your account has been suspended. Contact Wolfy support.");
        }
        if (!user.isEmailVerified() || user.getAccountStatus() == AccountStatus.PENDING_VERIFICATION) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "Please verify your email address before signing in.");
        }
        if (user.getAccountStatus() == AccountStatus.PENDING_APPROVAL) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_PENDING_APPROVAL", "Your account is awaiting administrator approval.");
        }
    }

    private String issueToken(User user, AuthTokenType type, long ttlAmount, ChronoUnit unit) {
        String rawToken = TokenHashUtil.generateOpaqueToken();
        AuthVerificationToken token = new AuthVerificationToken();
        token.setUser(user);
        token.setTokenType(type);
        token.setTokenHash(TokenHashUtil.sha256Hex(rawToken));
        token.setExpiresAt(Instant.now().plus(ttlAmount, unit));
        verificationTokenRepository.save(token);
        return rawToken;
    }

    private void invalidateUnconsumedTokens(UUID userId, AuthTokenType type) {
        Instant now = Instant.now();
        List<AuthVerificationToken> existing = verificationTokenRepository.findAllByUserIdAndTokenTypeAndConsumedAtIsNull(userId, type);
        for (AuthVerificationToken token : existing) {
            token.setConsumedAt(now);
        }
        if (!existing.isEmpty()) {
            verificationTokenRepository.saveAll(existing);
        }
    }

    public void revokeAllUserSessions(UUID userId, Instant now, String reason) {
        List<UserSession> active = userSessionRepository.findAllByUserIdAndRevokedAtIsNull(userId);
        for (UserSession session : active) {
            session.setRevokedAt(now);
            session.setRevocationReason(reason);
        }
        if (!active.isEmpty()) {
            userSessionRepository.saveAll(active);
        }
    }

    private void revokeTokenFamily(UUID familyId, Instant now, String reason) {
        List<UserSession> familySessions = userSessionRepository.findAllByTokenFamilyIdAndRevokedAtIsNull(familyId);
        for (UserSession session : familySessions) {
            session.setRevokedAt(now);
            session.setRevocationReason(reason);
        }
        if (!familySessions.isEmpty()) {
            userSessionRepository.saveAll(familySessions);
        }
    }

    private void validatePasswordStrength(String password) {
        if (password == null || password.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WEAK_PASSWORD", "Password must be at least 8 characters long");
        }
        boolean hasUpper = false;
        boolean hasLower = false;
        boolean hasDigitOrSymbol = false;
        for (char c : password.toCharArray()) {
            if (Character.isUpperCase(c)) {
                hasUpper = true;
            } else if (Character.isLowerCase(c)) {
                hasLower = true;
            } else if (Character.isDigit(c) || !Character.isWhitespace(c)) {
                hasDigitOrSymbol = true;
            }
        }
        if (!hasUpper || !hasLower || !hasDigitOrSymbol) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "WEAK_PASSWORD",
                    "Password must include uppercase, lowercase, and a number or symbol");
        }
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}

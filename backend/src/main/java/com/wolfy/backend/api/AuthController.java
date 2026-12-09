package com.wolfy.backend.api;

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
import com.wolfy.backend.security.WolfyPrincipal;
import com.wolfy.backend.service.AuthService;
import com.wolfy.backend.service.ClientMetadata;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register/student")
    public ResponseEntity<RegistrationResponse> registerStudent(
            @Valid @RequestBody StudentRegisterRequest request,
            HttpServletRequest httpRequest) {
        ClientMetadata meta = ClientMetadata.fromRequest(httpRequest, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerStudent(request, meta));
    }

    @PostMapping("/register/college-admin")
    public ResponseEntity<RegistrationResponse> registerCollegeAdmin(
            @Valid @RequestBody CollegeAdminRegisterRequest request,
            HttpServletRequest httpRequest) {
        ClientMetadata meta = ClientMetadata.fromRequest(httpRequest, null);
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.registerCollegeAdmin(request, meta));
    }

    @PostMapping("/verify-email")
    public ActionMessageResponse verifyEmail(
            @Valid @RequestBody VerifyEmailRequest request,
            HttpServletRequest httpRequest) {
        return authService.verifyEmail(request, ClientMetadata.fromRequest(httpRequest, null));
    }

    @PostMapping("/resend-verification")
    public ActionMessageResponse resendVerification(
            @Valid @RequestBody EmailOnlyRequest request,
            HttpServletRequest httpRequest) {
        return authService.resendVerification(request, ClientMetadata.fromRequest(httpRequest, null));
    }

    @PostMapping("/login")
    public AuthTokenResponse login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {
        return authService.login(request, ClientMetadata.fromRequest(httpRequest, request.deviceLabel()));
    }

    @PostMapping("/refresh")
    public AuthTokenResponse refresh(
            @Valid @RequestBody RefreshTokenRequest request,
            HttpServletRequest httpRequest) {
        return authService.refresh(request, ClientMetadata.fromRequest(httpRequest, request.deviceLabel()));
    }

    @PostMapping("/forgot-password")
    public ActionMessageResponse forgotPassword(
            @Valid @RequestBody EmailOnlyRequest request,
            HttpServletRequest httpRequest) {
        return authService.forgotPassword(request, ClientMetadata.fromRequest(httpRequest, null));
    }

    @PostMapping("/reset-password")
    public ActionMessageResponse resetPassword(
            @Valid @RequestBody ResetPasswordRequest request,
            HttpServletRequest httpRequest) {
        return authService.resetPassword(request, ClientMetadata.fromRequest(httpRequest, null));
    }

    @GetMapping("/me")
    public UserProfile me(@AuthenticationPrincipal WolfyPrincipal principal) {
        return authService.getCurrentUser(principal);
    }

    @PostMapping("/logout")
    public ActionMessageResponse logout(
            @AuthenticationPrincipal WolfyPrincipal principal,
            HttpServletRequest httpRequest) {
        return authService.logout(principal, ClientMetadata.fromRequest(httpRequest, null));
    }

    @PostMapping("/logout-all")
    public ActionMessageResponse logoutAll(
            @AuthenticationPrincipal WolfyPrincipal principal,
            HttpServletRequest httpRequest) {
        return authService.logoutAll(principal, ClientMetadata.fromRequest(httpRequest, null));
    }

    @GetMapping("/sessions")
    public List<SessionView> sessions(@AuthenticationPrincipal WolfyPrincipal principal) {
        return authService.listSessions(principal);
    }

    @DeleteMapping("/sessions/{sessionId}")
    public ActionMessageResponse revokeSession(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @PathVariable UUID sessionId,
            HttpServletRequest httpRequest) {
        return authService.revokeSession(principal, sessionId, ClientMetadata.fromRequest(httpRequest, null));
    }
}

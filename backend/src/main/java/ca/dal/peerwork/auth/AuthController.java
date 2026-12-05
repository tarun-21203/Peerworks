package ca.dal.peerwork.auth;

import ca.dal.peerwork.auth.dto.AuthResponse;
import ca.dal.peerwork.auth.dto.ForgotPasswordRequest;
import ca.dal.peerwork.auth.dto.LoginRequest;
import ca.dal.peerwork.auth.dto.MessageResponse;
import ca.dal.peerwork.auth.dto.RegisterRequest;
import ca.dal.peerwork.auth.dto.ResetPasswordRequest;
import ca.dal.peerwork.auth.dto.ResendVerificationRequest;
import ca.dal.peerwork.auth.dto.UserDto;
import ca.dal.peerwork.auth.dto.VerifyEmailRequest;
import ca.dal.peerwork.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authentication endpoints. Coordinates HTTP and delegates all business rules
 * to {@link AuthService}; see docs/API_DOCUMENTATION.md for the contract.
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final String BEARER_PREFIX = "Bearer ";

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<MessageResponse> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        String message = "Account created. Please check your Dal email to verify your address.";
        return ResponseEntity.status(HttpStatus.CREATED).body(new MessageResponse(message));
    }

    @PostMapping("/verify")
    public ResponseEntity<MessageResponse> verify(@Valid @RequestBody VerifyEmailRequest request) {
        authService.verifyEmail(request.token());
        return ResponseEntity.ok(new MessageResponse("Email verified. You can now log in."));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<MessageResponse> resendVerification(
            @Valid @RequestBody ResendVerificationRequest request) {
        authService.resendVerification(request.email());
        // Always respond the same way so attackers cannot probe registered addresses.
        return ResponseEntity.ok(
                new MessageResponse("If the email is registered, a new verification link was sent."));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<MessageResponse> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request) {
        authService.requestPasswordReset(request.email());
        // Always respond the same way so attackers cannot probe registered addresses.
        return ResponseEntity.ok(
                new MessageResponse("If the email is registered, a password reset link was sent."));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<MessageResponse> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPassword(request.token(), request.newPassword());
        return ResponseEntity.ok(
                new MessageResponse("Password reset. You can now log in with your new password."));
    }

    @PostMapping("/logout")
    public ResponseEntity<MessageResponse> logout(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            authService.logout(header.substring(BEARER_PREFIX.length()));
        }
        return ResponseEntity.ok(new MessageResponse("Logged out."));
    }

    /** Returns the authenticated user; used by the frontend to restore sessions. */
    @GetMapping("/me")
    public ResponseEntity<UserDto> me(@AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(authService.currentUser(userId));
    }
}

package ca.dal.peerwork.service;

import ca.dal.peerwork.auth.EmailAddresses;
import ca.dal.peerwork.auth.dto.AuthResponse;
import ca.dal.peerwork.auth.dto.LoginRequest;
import ca.dal.peerwork.auth.dto.RegisterRequest;
import ca.dal.peerwork.auth.dto.UserDto;
import ca.dal.peerwork.exception.DomainExceptions.AccountSuspendedException;
import ca.dal.peerwork.exception.DomainExceptions.EmailAlreadyRegisteredException;
import ca.dal.peerwork.exception.DomainExceptions.EmailNotVerifiedException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidCredentialsException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidPasswordResetTokenException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidVerificationTokenException;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.security.RevokedToken;
import ca.dal.peerwork.security.RevokedTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.PasswordResetToken;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.VerificationToken;
import ca.dal.peerwork.user.VerificationTokenRepository;
import io.jsonwebtoken.Claims;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Authentication workflows: registration, email verification, login, logout.
 * All business rules live here; the controller only maps HTTP to calls.
 */
@Service
public class AuthService {

    private static final String INVALID_VERIFICATION_MESSAGE = "This verification link is invalid.";
    private static final String INVALID_RESET_MESSAGE = "This password reset link is invalid.";

    private final UserRepository userRepository;
    private final VerificationTokenRepository verificationTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final ProfileService profileService;
    private final long verificationTtlMinutes;
    private final long passwordResetTtlHours;
    private final String frontendBaseUrl;

    public AuthService(
            UserRepository userRepository,
            VerificationTokenRepository verificationTokenRepository,
            PasswordResetTokenRepository passwordResetTokenRepository,
            RevokedTokenRepository revokedTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailService emailService,
            ProfileService profileService,
            @Value("${peerwork.auth.verification-token-ttl-minutes:2}") long verificationTtlMinutes,
            @Value("${peerwork.auth.password-reset-token-ttl-hours:1}") long passwordResetTtlHours,
            @Value("${peerwork.auth.frontend-base-url:http://localhost:5173}") String frontendBaseUrl) {
        this.userRepository = userRepository;
        this.verificationTokenRepository = verificationTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailService = emailService;
        this.profileService = profileService;
        this.verificationTtlMinutes = verificationTtlMinutes;
        this.passwordResetTtlHours = passwordResetTtlHours;
        this.frontendBaseUrl = frontendBaseUrl;
    }

    /** US-01: creates an unverified account and sends the verification email. */
    @Transactional
    public UserDto register(RegisterRequest request) {
        String email = EmailAddresses.normalize(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new EmailAlreadyRegisteredException(email);
        }
        User user =
                new User(
                        request.name().trim(),
                        email,
                        passwordEncoder.encode(request.password()),
                        Role.STUDENT);
        userRepository.save(user);
        sendVerificationEmail(user);
        return UserDto.from(user, false); // a new account has no profile yet
    }

    /** US-02 AC1: consumes a valid token and marks the email verified. */
    @Transactional
    public void verifyEmail(String tokenValue) {
        VerificationToken token = findVerificationToken(tokenValue);
        if (!token.isUsable()) {
            throw new InvalidVerificationTokenException(
                    "This verification link has expired or was already used.");
        }
        User user = token.getUser();
        user.setEmailVerified(true);
        token.setConsumed(true);
        userRepository.save(user);
        verificationTokenRepository.save(token);
    }

    /** US-02 AC3: invalidates outstanding tokens and sends a fresh link. */
    @Transactional
    public void resendVerification(String emailRaw) {
        String email = EmailAddresses.normalize(emailRaw);
        var user = userRepository.findByEmail(email);
        if (user.isEmpty()) {
            return; // do not reveal whether the address is registered
        }
        if (user.get().isEmailVerified()) {
            throw new InvalidVerificationTokenException("This email is already verified.");
        }
        invalidateOutstandingTokens(user.get());
        sendVerificationEmail(user.get());
    }

    /** US-03 AC1: verifies credentials and issues a JWT for verified accounts. */
    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = EmailAddresses.normalize(request.email());
        User user =
                userRepository
                        .findByEmail(email)
                        .orElseThrow(InvalidCredentialsException::new);
        if (user.getPasswordHash() == null
                || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }
        if (!user.isEmailVerified()) {
            throw new EmailNotVerifiedException();
        }
        // US-46 AC2: checked after the password, so only the account owner
        // learns that it is suspended, why, and who to contact.
        if (user.isSuspended()) {
            throw new AccountSuspendedException(
                    userRepository.findEmailsByRole(Role.ADMIN), user.getSuspensionReason());
        }
        String token = jwtService.generateToken(user).token();
        return AuthResponse.bearer(token, UserDto.from(user, profileService.isActive(user.getId())));
    }

    /** US-03 AC3: revokes the token so the session ends server-side. */
    @Transactional
    public void logout(String rawToken) {
        Claims claims = jwtService.parseToken(rawToken).getPayload();
        Instant expiresAt = claims.getExpiration().toInstant();
        revokedTokenRepository.save(new RevokedToken(claims.getId(), expiresAt));
    }

    /**
     * Password reset request: invalidates outstanding reset tokens and emails a
     * fresh single-use link. Unknown addresses get no email but the same
     * response, so attackers cannot probe registered addresses. Accounts
     * without a password hash cannot reset by email.
     */
    @Transactional
    public void requestPasswordReset(String emailRaw) {
        String email = EmailAddresses.normalize(emailRaw);
        var user = userRepository.findByEmail(email);
        if (user.isEmpty() || user.get().getPasswordHash() == null) {
            return; // do not reveal whether the address is registered
        }
        invalidateOutstandingResetTokens(user.get());
        String tokenValue = UUID.randomUUID().toString();
        Instant expiresAt = Instant.now().plus(passwordResetTtlHours, ChronoUnit.HOURS);
        PasswordResetToken token = new PasswordResetToken(tokenValue, user.get(), expiresAt);
        passwordResetTokenRepository.save(token);
        String link = frontendBaseUrl + "/reset-password?token=" + tokenValue;
        emailService.sendPasswordResetEmail(user.get().getEmail(), user.get().getName(), link);
    }

    /** Consumes a valid reset token and sets the new password. */
    @Transactional
    public void resetPassword(String tokenValue, String newPassword) {
        PasswordResetToken token = findResetToken(tokenValue);
        if (!token.isUsable()) {
            throw new InvalidPasswordResetTokenException(
                    "This password reset link has expired or was already used.");
        }
        User user = token.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        token.setConsumed(true);
        userRepository.save(user);
        passwordResetTokenRepository.save(token);
    }

    @Transactional(readOnly = true)
    public UserDto currentUser(Long userId) {
        User user =
                userRepository
                        .findById(userId)
                        .orElseThrow(InvalidCredentialsException::new);
        return UserDto.from(user, profileService.isActive(userId));
    }

    private void sendVerificationEmail(User user) {
        String tokenValue = UUID.randomUUID().toString();
        Instant expiresAt = Instant.now().plus(verificationTtlMinutes, ChronoUnit.MINUTES);
        VerificationToken token = new VerificationToken(tokenValue, user, expiresAt);
        verificationTokenRepository.save(token);
        String link = frontendBaseUrl + "/verify-email?token=" + tokenValue;
        emailService.sendVerificationEmail(user.getEmail(), user.getName(), link);
    }

    private void invalidateOutstandingTokens(User user) {
        var outstanding = verificationTokenRepository.findByUserAndConsumedFalse(user);
        outstanding.forEach(t -> t.setConsumed(true));
        verificationTokenRepository.saveAll(outstanding);
    }

    private VerificationToken findVerificationToken(String tokenValue) {
        var token = verificationTokenRepository.findByToken(tokenValue);
        return token.orElseThrow(
                () -> new InvalidVerificationTokenException(INVALID_VERIFICATION_MESSAGE));
    }

    private PasswordResetToken findResetToken(String tokenValue) {
        var token = passwordResetTokenRepository.findByToken(tokenValue);
        return token.orElseThrow(
                () -> new InvalidPasswordResetTokenException(INVALID_RESET_MESSAGE));
    }

    private void invalidateOutstandingResetTokens(User user) {
        var outstanding = passwordResetTokenRepository.findByUserAndConsumedFalse(user);
        outstanding.forEach(t -> t.setConsumed(true));
        passwordResetTokenRepository.saveAll(outstanding);
    }
}

package ca.dal.peerwork.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ca.dal.peerwork.auth.dto.LoginRequest;
import ca.dal.peerwork.auth.dto.RegisterRequest;
import ca.dal.peerwork.exception.DomainExceptions.EmailAlreadyRegisteredException;
import ca.dal.peerwork.exception.DomainExceptions.EmailNotVerifiedException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidCredentialsException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidPasswordResetTokenException;
import ca.dal.peerwork.exception.DomainExceptions.InvalidVerificationTokenException;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.security.RevokedTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.PasswordResetToken;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.VerificationToken;
import ca.dal.peerwork.user.VerificationTokenRepository;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    private static final String SECRET = "test-secret-0123456789-abcdefghijklmnop";

    @Mock UserRepository userRepository;
    @Mock VerificationTokenRepository verificationTokenRepository;
    @Mock PasswordResetTokenRepository passwordResetTokenRepository;
    @Mock RevokedTokenRepository revokedTokenRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtService jwtService;
    @Mock EmailService emailService;
    @Mock ProfileService profileService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService =
                new AuthService(
                        userRepository,
                        verificationTokenRepository,
                        passwordResetTokenRepository,
                        revokedTokenRepository,
                        passwordEncoder,
                        jwtService,
                        emailService,
                        profileService,
                        2,
                        1,
                        "http://localhost:5173");
    }

    private final Locale originalLocale = Locale.getDefault();

    @AfterEach
    void restoreLocale() {
        Locale.setDefault(originalLocale);
    }

    private User user(boolean verified) {
        User u = new User("Test User", "test@dal.ca", "hashed", Role.STUDENT);
        ReflectionTestUtils.setField(u, "id", 7L);
        u.setEmailVerified(verified);
        return u;
    }

    @Test
    void registerCreatesUnverifiedAccountAndSendsEmail() {
        when(userRepository.existsByEmail("test@dal.ca")).thenReturn(false);
        when(passwordEncoder.encode("Str0ng!Pass")).thenReturn("hashed");

        var dto = authService.register(new RegisterRequest("Test User", "TEST@dal.ca", "Str0ng!Pass"));

        assertEquals("test@dal.ca", dto.email());
        assertFalse(dto.emailVerified());
        assertFalse(dto.profileComplete());
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertFalse(userCaptor.getValue().isEmailVerified());
        verify(emailService).sendVerificationEmail(eq("test@dal.ca"), anyString(), anyString());
        verify(verificationTokenRepository).save(any(VerificationToken.class));
    }

    @Test
    void verificationLinkExpiresAfterTwoMinutes() {
        when(userRepository.existsByEmail("test@dal.ca")).thenReturn(false);
        when(passwordEncoder.encode("Str0ng!Pass")).thenReturn("hashed");
        Instant before = Instant.now();

        authService.register(new RegisterRequest("Test User", "test@dal.ca", "Str0ng!Pass"));

        var captor = ArgumentCaptor.forClass(VerificationToken.class);
        verify(verificationTokenRepository).save(captor.capture());
        Instant expiresAt = captor.getValue().getExpiresAt();
        assertFalse(expiresAt.isBefore(before.plusSeconds(120)));
        assertTrue(expiresAt.isBefore(Instant.now().plusSeconds(121)));
        verify(emailService)
                .sendVerificationEmail(
                        eq("test@dal.ca"),
                        anyString(),
                        org.mockito.ArgumentMatchers.endsWith(captor.getValue().getToken()));
    }

    private static String eq(String s) {
        return org.mockito.ArgumentMatchers.eq(s);
    }

    @Test
    void registerRejectsDuplicateEmail() {
        when(userRepository.existsByEmail("test@dal.ca")).thenReturn(true);

        assertThrows(
                EmailAlreadyRegisteredException.class,
                () -> authService.register(new RegisterRequest("Test", "test@dal.ca", "Str0ng!Pass")));
        verify(userRepository, never()).save(any());
    }

    @Test
    void verifyEmailMarksAccountVerified() {
        User u = user(false);
        VerificationToken token =
                new VerificationToken("tok", u, Instant.now().plusSeconds(3600));
        when(verificationTokenRepository.findByToken("tok")).thenReturn(Optional.of(token));

        authService.verifyEmail("tok");

        assertTrue(u.isEmailVerified());
        assertTrue(token.isConsumed());
    }

    @Test
    void verifyEmailRejectsUnknownToken() {
        when(verificationTokenRepository.findByToken("nope")).thenReturn(Optional.empty());
        assertThrows(InvalidVerificationTokenException.class, () -> authService.verifyEmail("nope"));
    }

    @Test
    void verifyEmailRejectsExpiredToken() {
        VerificationToken token =
                new VerificationToken("tok", user(false), Instant.now().minusSeconds(10));
        when(verificationTokenRepository.findByToken("tok")).thenReturn(Optional.of(token));
        assertThrows(InvalidVerificationTokenException.class, () -> authService.verifyEmail("tok"));
    }

    @Test
    void resendVerificationInvalidatesOldTokensAndSendsNew() {
        User u = user(false);
        VerificationToken old = new VerificationToken("old", u, Instant.now().plusSeconds(3600));
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(verificationTokenRepository.findByUserAndConsumedFalse(u)).thenReturn(List.of(old));

        authService.resendVerification("test@dal.ca");

        assertTrue(old.isConsumed());
        verify(verificationTokenRepository).save(any(VerificationToken.class));
        verify(emailService).sendVerificationEmail(eq("test@dal.ca"), anyString(), anyString());
    }

    @Test
    void resendVerificationDoesNotRevealUnknownEmail() {
        when(userRepository.findByEmail("ghost@dal.ca")).thenReturn(Optional.empty());

        authService.resendVerification("ghost@dal.ca"); // no exception

        verify(emailService, never()).sendVerificationEmail(anyString(), anyString(), anyString());
    }

    @Test
    void resendVerificationRejectsAlreadyVerified() {
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(user(true)));
        assertThrows(
                InvalidVerificationTokenException.class,
                () -> authService.resendVerification("test@dal.ca"));
    }

    @Test
    void loginIssuesTokenForVerifiedUser() {
        User u = user(true);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Str0ng!Pass", "hashed")).thenReturn(true);
        when(jwtService.generateToken(u))
                .thenReturn(new JwtService.GeneratedToken("jwt", "jti-1", Instant.now()));

        var response = authService.login(new LoginRequest("test@dal.ca", "Str0ng!Pass"));

        assertEquals("jwt", response.accessToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals("test@dal.ca", response.user().email());
        assertFalse(response.user().profileComplete());
    }

    @Test
    void loginReportsCompleteProfile() {
        // US-04 AC3: the client learns at login whether browsing is unlocked.
        User u = user(true);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Str0ng!Pass", "hashed")).thenReturn(true);
        when(jwtService.generateToken(u))
                .thenReturn(new JwtService.GeneratedToken("jwt", "jti-1", Instant.now()));
        when(profileService.isActive(7L)).thenReturn(true);

        var response = authService.login(new LoginRequest("test@dal.ca", "Str0ng!Pass"));

        assertTrue(response.user().profileComplete());
    }

    @Test
    void currentUserReportsProfileStatus() {
        when(userRepository.findById(7L)).thenReturn(Optional.of(user(true)));
        when(profileService.isActive(7L)).thenReturn(true);

        assertTrue(authService.currentUser(7L).profileComplete());
    }

    @Test
    void loginRejectsWrongPasswordWithGenericError() {
        User u = user(true);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);
        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(new LoginRequest("test@dal.ca", "wrong")));
    }

    @Test
    void loginRejectsUnknownEmailWithGenericError() {
        when(userRepository.findByEmail("ghost@dal.ca")).thenReturn(Optional.empty());
        assertThrows(
                InvalidCredentialsException.class,
                () -> authService.login(new LoginRequest("ghost@dal.ca", "whatever")));
    }

    @Test
    void loginRejectsUnverifiedAccount() {
        User u = user(false);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Str0ng!Pass", "hashed")).thenReturn(true);
        assertThrows(
                EmailNotVerifiedException.class,
                () -> authService.login(new LoginRequest("test@dal.ca", "Str0ng!Pass")));
    }

    @Test
    void logoutRevokesTheTokenId() {
        JwtService realJwt = new JwtService(SECRET, 3_600_000);
        User u = user(true);
        String token = realJwt.generateToken(u).token();
        AuthService serviceWithRealJwt =
                new AuthService(
                        userRepository,
                        verificationTokenRepository,
                        passwordResetTokenRepository,
                        revokedTokenRepository,
                        passwordEncoder,
                        realJwt,
                        emailService,
                        profileService,
                        2,
                        1,
                        "http://localhost:5173");

        serviceWithRealJwt.logout(token);

        var captor = ArgumentCaptor.forClass(ca.dal.peerwork.security.RevokedToken.class);
        verify(revokedTokenRepository).save(captor.capture());
        assertEquals(realJwt.parseToken(token).getPayload().getId(), captor.getValue().getJti());
    }

    @Test
    void requestPasswordResetSendsEmailForRegisteredUser() {
        User u = user(true);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordResetTokenRepository.findByUserAndConsumedFalse(u))
                .thenReturn(List.of());

        authService.requestPasswordReset("test@dal.ca");

        var captor = ArgumentCaptor.forClass(PasswordResetToken.class);
        verify(passwordResetTokenRepository).save(captor.capture());
        assertTrue(captor.getValue().isUsable());
        verify(emailService)
                .sendPasswordResetEmail(
                        org.mockito.ArgumentMatchers.eq("test@dal.ca"),
                        org.mockito.ArgumentMatchers.eq("Test User"),
                        org.mockito.ArgumentMatchers.contains("/reset-password?token="));
    }

    @Test
    void requestPasswordResetIsSilentForUnknownEmail() {
        when(userRepository.findByEmail("nobody@dal.ca")).thenReturn(Optional.empty());

        authService.requestPasswordReset("nobody@dal.ca");

        verify(passwordResetTokenRepository, never()).save(any());
        verify(emailService, never())
                .sendPasswordResetEmail(anyString(), anyString(), anyString());
    }

    @Test
    void requestPasswordResetSkipsPasswordlessAccounts() {
        User u = user(true);
        ReflectionTestUtils.setField(u, "passwordHash", null);
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));

        authService.requestPasswordReset("test@dal.ca");

        verify(passwordResetTokenRepository, never()).save(any());
        verify(emailService, never())
                .sendPasswordResetEmail(anyString(), anyString(), anyString());
    }

    @Test
    void requestPasswordResetInvalidatesOutstandingTokens() {
        User u = user(true);
        PasswordResetToken old =
                new PasswordResetToken("old-token", u, Instant.now().plusSeconds(3600));
        when(userRepository.findByEmail("test@dal.ca")).thenReturn(Optional.of(u));
        when(passwordResetTokenRepository.findByUserAndConsumedFalse(u))
                .thenReturn(List.of(old));

        authService.requestPasswordReset("test@dal.ca");

        assertTrue(old.isConsumed());
    }

    @Test
    void resetPasswordUpdatesHashAndConsumesToken() {
        User u = user(true);
        PasswordResetToken token =
                new PasswordResetToken("reset-token", u, Instant.now().plusSeconds(3600));
        when(passwordResetTokenRepository.findByToken("reset-token"))
                .thenReturn(Optional.of(token));
        when(passwordEncoder.encode("NewStr0ng!Pass")).thenReturn("new-hashed");

        authService.resetPassword("reset-token", "NewStr0ng!Pass");

        assertEquals("new-hashed", u.getPasswordHash());
        assertTrue(token.isConsumed());
        verify(userRepository).save(u);
    }

    @Test
    void resetPasswordRejectsUnknownToken() {
        when(passwordResetTokenRepository.findByToken("bogus")).thenReturn(Optional.empty());

        assertThrows(
                InvalidPasswordResetTokenException.class,
                () -> authService.resetPassword("bogus", "NewStr0ng!Pass"));
    }

    @Test
    void resetPasswordRejectsExpiredToken() {
        User u = user(true);
        PasswordResetToken token =
                new PasswordResetToken("old-token", u, Instant.now().minusSeconds(60));
        when(passwordResetTokenRepository.findByToken("old-token"))
                .thenReturn(Optional.of(token));

        assertThrows(
                InvalidPasswordResetTokenException.class,
                () -> authService.resetPassword("old-token", "NewStr0ng!Pass"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void resetPasswordRejectsConsumedToken() {
        User u = user(true);
        PasswordResetToken token =
                new PasswordResetToken("used-token", u, Instant.now().plusSeconds(3600));
        token.setConsumed(true);
        when(passwordResetTokenRepository.findByToken("used-token"))
                .thenReturn(Optional.of(token));

        assertThrows(
                InvalidPasswordResetTokenException.class,
                () -> authService.resetPassword("used-token", "NewStr0ng!Pass"));
        verify(userRepository, never()).save(any());
    }

    // In a Turkish default locale, "I".toLowerCase() is the dotless "ı". The stored
    // address and the login lookup must not depend on the server's locale.
    @Test
    void registerStoresTheSameEmailWhateverTheServerLocale() {
        Locale.setDefault(Locale.forLanguageTag("tr-TR"));
        when(userRepository.existsByEmail("iris@dal.ca")).thenReturn(false);
        when(passwordEncoder.encode("Str0ng!Pass")).thenReturn("hashed");

        var dto = authService.register(new RegisterRequest("Iris Lee", "IRIS@dal.ca", "Str0ng!Pass"));

        assertEquals("iris@dal.ca", dto.email());
    }

    @Test
    void loginFindsTheAccountWhateverTheServerLocale() {
        Locale.setDefault(Locale.forLanguageTag("tr-TR"));
        User u = user(true);
        when(userRepository.findByEmail("iris@dal.ca")).thenReturn(Optional.of(u));
        when(passwordEncoder.matches("Str0ng!Pass", "hashed")).thenReturn(true);
        when(jwtService.generateToken(u))
                .thenReturn(new JwtService.GeneratedToken("jwt", "jti-1", Instant.now()));

        var response = authService.login(new LoginRequest("IRIS@dal.ca", "Str0ng!Pass"));

        assertEquals("jwt", response.accessToken());
    }
}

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
import ca.dal.peerwork.exception.DomainExceptions.InvalidVerificationTokenException;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.security.RevokedTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationToken;
import ca.dal.peerwork.user.VerificationTokenRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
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
    @Mock RevokedTokenRepository revokedTokenRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtService jwtService;
    @Mock EmailService emailService;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService =
                new AuthService(
                        userRepository,
                        verificationTokenRepository,
                        revokedTokenRepository,
                        passwordEncoder,
                        jwtService,
                        emailService,
                        24,
                        "http://localhost:5173");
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
        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        assertFalse(userCaptor.getValue().isEmailVerified());
        verify(emailService).sendVerificationEmail(eq("test@dal.ca"), anyString(), anyString());
        verify(verificationTokenRepository).save(any(VerificationToken.class));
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
                        revokedTokenRepository,
                        passwordEncoder,
                        realJwt,
                        emailService,
                        24,
                        "http://localhost:5173");

        serviceWithRealJwt.logout(token);

        var captor = ArgumentCaptor.forClass(ca.dal.peerwork.security.RevokedToken.class);
        verify(revokedTokenRepository).save(captor.capture());
        assertEquals(realJwt.parseToken(token).getPayload().getId(), captor.getValue().getJti());
    }
}

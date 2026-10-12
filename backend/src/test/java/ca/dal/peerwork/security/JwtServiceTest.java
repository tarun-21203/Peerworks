package ca.dal.peerwork.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class JwtServiceTest {

    private static final String SECRET = "test-secret-0123456789-abcdefghijklmnop";

    private final JwtService jwtService = new JwtService(SECRET, 3_600_000);

    private User user() {
        User user = new User("Test User", "test@dal.ca", "hashed", Role.STUDENT);
        ReflectionTestUtils.setField(user, "id", 42L);
        return user;
    }

    @Test
    void generatedTokenCarriesUserIdentity() {
        var generated = jwtService.generateToken(user());

        assertNotNull(generated.token());
        assertNotNull(generated.jti());
        Claims claims = jwtService.parseToken(generated.token()).getPayload();
        assertEquals("42", claims.getSubject());
        assertEquals("test@dal.ca", claims.get("email", String.class));
        assertEquals("STUDENT", claims.get("role", String.class));
        assertTrue(claims.getExpiration().after(claims.getIssuedAt()));
    }

    @Test
    void tamperedTokenIsRejected() {
        var generated = jwtService.generateToken(user());
        String tampered = generated.token().substring(0, generated.token().length() - 2) + "xx";
        assertThrows(JwtException.class, () -> jwtService.parseToken(tampered));
    }

    @Test
    void tokenFromAnotherSecretIsRejected() {
        var other = new JwtService("another-secret-0123456789-abcdefghijklm", 3_600_000);
        String token = other.generateToken(user()).token();
        assertThrows(JwtException.class, () -> jwtService.parseToken(token));
    }

    @Test
    void expiredTokenIsRejected() {
        var immediate = new JwtService(SECRET, -1_000L);
        String token = immediate.generateToken(user()).token();
        assertThrows(ExpiredJwtException.class, () -> jwtService.parseToken(token));
    }

    @Test
    void shortSecretIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> new JwtService("too-short", 1000));
    }

    @Test
    void eachTokenGetsAUniqueId() {
        var first = jwtService.generateToken(user());
        var second = jwtService.generateToken(user());
        assertNotEquals(first.jti(), second.jti());
    }
}

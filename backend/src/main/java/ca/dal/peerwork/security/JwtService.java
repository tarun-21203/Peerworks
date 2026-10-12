package ca.dal.peerwork.security;

import ca.dal.peerwork.user.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Issues and validates HS256 JWT access tokens. The subject is the user id;
 * the JWT id (jti) is stored so logout can revoke individual tokens.
 */
@Service
public class JwtService {

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${peerwork.jwt.secret}") String secret,
            @Value("${peerwork.jwt.expiration-ms:86400000}") long expirationMs) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("peerwork.jwt.secret must be at least 32 bytes long");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public GeneratedToken generateToken(User user) {
        String jti = UUID.randomUUID().toString();
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(expirationMs);
        String token =
                Jwts.builder()
                        .subject(user.getId().toString())
                        .claim("email", user.getEmail())
                        .claim("role", user.getRole().name())
                        .id(jti)
                        .issuedAt(Date.from(now))
                        .expiration(Date.from(expiresAt))
                        .signWith(signingKey)
                        .compact();
        return new GeneratedToken(token, jti, expiresAt);
    }

    /**
     * Parses and verifies the signature and expiry. Throws a
     * {@link io.jsonwebtoken.JwtException} (or {@link IllegalArgumentException})
     * when the token is invalid.
     */
    public Jws<Claims> parseToken(String token) {
        return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token);
    }

    public record GeneratedToken(String token, String jti, Instant expiresAt) {}
}

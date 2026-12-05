package ca.dal.peerwork.security;

import ca.dal.peerwork.user.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtBuilder;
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

    /** HS256 needs a key of at least 256 bits. */
    private static final int MIN_SECRET_BYTES = 32;

    private final SecretKey signingKey;
    private final long expirationMs;

    public JwtService(
            @Value("${peerwork.jwt.secret}") String secret,
            @Value("${peerwork.jwt.expiration-ms:86400000}") long expirationMs) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalArgumentException("peerwork.jwt.secret must be at least 32 bytes long");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public GeneratedToken generateToken(User user) {
        String jti = UUID.randomUUID().toString();
        Instant now = Instant.now();
        Instant expiresAt = now.plusMillis(expirationMs);
        JwtBuilder builder = Jwts.builder();
        builder.subject(user.getId().toString());
        builder.claim("email", user.getEmail());
        builder.claim("role", user.getRole().name());
        builder.id(jti);
        builder.issuedAt(Date.from(now));
        builder.expiration(Date.from(expiresAt));
        builder.signWith(signingKey);
        return new GeneratedToken(builder.compact(), jti, expiresAt);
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

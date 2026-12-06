package ca.dal.peerwork.security;

import ca.dal.peerwork.exception.AccountSuspendedError;
import ca.dal.peerwork.exception.DomainExceptions.AccountSuspendedException;
import ca.dal.peerwork.health.HealthController;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Authenticates requests carrying a {@code Bearer} JWT. Public auth endpoints
 * are skipped; every other request must present a valid, non-revoked token
 * belonging to a verified user (US-02 AC2 / US-03 AC2) who is not
 * suspended (US-46).
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private static final List<String> PUBLIC_PATTERNS =
            List.of(
                    "/api/v1/auth/register",
                    "/api/v1/auth/login",
                    "/api/v1/auth/verify",
                    "/api/v1/auth/resend-verification",
                    "/api/v1/auth/forgot-password",
                    "/api/v1/auth/reset-password",
                    "/error");

    /**
     * US-46: all a suspended session may still do is read its notifications
     * (where the suspension notice is) and log out.
     */
    private static final List<String> SUSPENDED_ALLOWED_PATTERNS =
            List.of("/api/v1/auth/logout", "/api/v1/notifications", "/api/v1/notifications/**");

    private final AntPathMatcher pathMatcher = new AntPathMatcher();
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final RevokedTokenRepository revokedTokenRepository;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            RevokedTokenRepository revokedTokenRepository,
            ObjectMapper objectMapper) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.revokedTokenRepository = revokedTokenRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean isPublicGet = isPublicGet(request, path);

        String header = request.getHeader("Authorization");
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            if (isPublic(path) || isPublicGet) {
                filterChain.doFilter(request, response);
                return;
            }
            writeError(response, HttpStatus.UNAUTHORIZED, "Authentication required. Please log in.");
            return;
        }

        final Claims claims;
        try {
            claims = jwtService.parseToken(header.substring(BEARER_PREFIX.length())).getPayload();
        } catch (Exception e) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Invalid or expired token. Please log in again.");
            return;
        }

        if (revokedTokenRepository.existsById(claims.getId())) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Session has ended. Please log in again.");
            return;
        }

        Optional<User> user = userRepository.findById(Long.valueOf(claims.getSubject()));
        if (user.isEmpty()) {
            writeError(response, HttpStatus.UNAUTHORIZED, "Account no longer exists. Please log in again.");
            return;
        }

        // US-02 AC2: unverified accounts cannot use the app. Logout stays
        // available so a session can always be ended.
        if (!user.get().isEmailVerified() && !"/api/v1/auth/logout".equals(path)) {
            writeError(
                    response,
                    HttpStatus.FORBIDDEN,
                    "Please verify your Dal email before continuing.");
            return;
        }

        // US-46: a user suspended while logged in loses access on their next
        // request, not when their token expires.
        if (user.get().isSuspended() && !isSuspendedAllowed(path)) {
            writeSuspended(response, path, user.get().getSuspensionReason());
            return;
        }

        Long userId = user.get().getId();
        var authority = new SimpleGrantedAuthority("ROLE_" + user.get().getRole().name());
        var authentication = new UsernamePasswordAuthenticationToken(userId, null, List.of(authority));
        SecurityContextHolder.getContext().setAuthentication(authentication);
        request.setAttribute("currentUser", user.get());
        filterChain.doFilter(request, response);
    }

    /** The deploy health probe sends no token, and a stray one must not fail it. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return HealthController.PATH.equals(request.getRequestURI());
    }

    private boolean isPublic(String path) {
        return PUBLIC_PATTERNS.stream().anyMatch(p -> pathMatcher.match(p, path));
    }

    /** Public read-only browsing of postings needs no login. */
    private boolean isPublicGet(HttpServletRequest request, String path) {
        if (!"GET".equalsIgnoreCase(request.getMethod())) {
            return false;
        }
        if (pathMatcher.match("/api/v1/postings", path)) {
            return true;
        }
        boolean isPostingDetail = pathMatcher.match("/api/v1/postings/*", path);
        return isPostingDetail && !path.endsWith("/my") && !path.contains("/applications");
    }

    private boolean isSuspendedAllowed(String path) {
        return SUSPENDED_ALLOWED_PATTERNS.stream().anyMatch(p -> pathMatcher.match(p, path));
    }

    private void writeSuspended(HttpServletResponse response, String path, String reason)
            throws IOException {
        HttpStatus status = HttpStatus.FORBIDDEN;
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(
                response.getWriter(),
                new AccountSuspendedError(
                        Instant.now(),
                        status.value(),
                        status.getReasonPhrase(),
                        AccountSuspendedException.MESSAGE,
                        path,
                        AccountSuspendedException.CODE,
                        userRepository.findEmailsByRole(Role.ADMIN),
                        reason));
    }

    private void writeError(HttpServletResponse response, HttpStatus status, String message)
            throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        objectMapper.writeValue(response.getWriter(), body);
    }
}

package ca.dal.peerwork.security;

import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

/**
 * Handles a successful Google sign-in: only Dal identities are accepted
 * (Google {@code hd} claim or {@code @dal.ca} email suffix). The first
 * sign-in provisions a verified local account; repeat sign-ins link to the
 * existing account by email. The frontend receives an application JWT via the
 * OAuth callback page, which stores it like a normal login token.
 */
@Component
public class OAuth2LoginSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final String allowedDomain;
    private final String frontendBaseUrl;

    public OAuth2LoginSuccessHandler(
            UserRepository userRepository,
            JwtService jwtService,
            @Value("${peerwork.auth.allowed-email-domain:dal.ca}") String allowedDomain,
            @Value("${peerwork.auth.frontend-base-url:http://localhost:5173}") String frontendBaseUrl) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.allowedDomain = allowedDomain;
        this.frontendBaseUrl = frontendBaseUrl;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request, HttpServletResponse response, Authentication authentication)
            throws IOException {
        OidcUser oidcUser = (OidcUser) authentication.getPrincipal();
        String email = oidcUser.getEmail();
        String hostedDomain = (String) oidcUser.getClaims().get("hd");

        boolean dalIdentity =
                allowedDomain.equalsIgnoreCase(hostedDomain)
                        || (email != null
                                && email.toLowerCase()
                                        .endsWith("@" + allowedDomain.toLowerCase()));

        if (!dalIdentity) {
            getRedirectStrategy()
                    .sendRedirect(request, response, frontendBaseUrl + "/login?error=non_dal_email");
            return;
        }

        String name =
                oidcUser.getFullName() != null && !oidcUser.getFullName().isBlank()
                        ? oidcUser.getFullName()
                        : email;

        User user =
                userRepository
                        .findByEmail(email)
                        .map(
                                existing -> {
                                    if (!existing.isEmailVerified()) {
                                        existing.setEmailVerified(true);
                                        return userRepository.save(existing);
                                    }
                                    return existing;
                                })
                        .orElseGet(
                                () -> {
                                    User created = new User(name, email, null, Role.STUDENT);
                                    created.setEmailVerified(true);
                                    return userRepository.save(created);
                                });

        String token = jwtService.generateToken(user).token();
        String target =
                frontendBaseUrl
                        + "/oauth/callback?token="
                        + URLEncoder.encode(token, StandardCharsets.UTF_8);
        getRedirectStrategy().sendRedirect(request, response, target);
    }
}

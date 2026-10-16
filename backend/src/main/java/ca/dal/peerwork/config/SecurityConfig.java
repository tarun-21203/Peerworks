package ca.dal.peerwork.config;

import ca.dal.peerwork.security.CookieOAuth2AuthorizationRequestRepository;
import ca.dal.peerwork.security.JwtAuthenticationFilter;
import ca.dal.peerwork.security.OAuth2LoginSuccessHandler;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationFailureHandler;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Stateless JWT security. CSRF is disabled because the API authenticates with
 * a Bearer token sent in the Authorization header (not cookies), so there is
 * no ambient credential for a malicious site to abuse; the OAuth2 flow keeps
 * its own {@code state} parameter for CSRF protection.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private static final String[] PUBLIC_ENDPOINTS = {
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/verify",
        "/api/v1/auth/resend-verification",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/oauth2/authorization/**",
        "/login/oauth2/code/**",
        "/error"
    };

    @Bean
    SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            CookieOAuth2AuthorizationRequestRepository cookieAuthorizationRequestRepository,
            OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler,
            @Value("${spring.security.oauth2.client.registration.google.client-id:}")
                    String googleClientId,
            @Value("${spring.security.oauth2.client.registration.google.client-secret:}")
                    String googleClientSecret,
            @Value("${peerwork.auth.frontend-base-url:http://localhost:5173}") String frontendBaseUrl)
            throws Exception {
        http.csrf(AbstractHttpConfigurer::disable)
                .cors(Customizer.withDefaults())
                .sessionManagement(
                        session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        auth -> auth.requestMatchers(PUBLIC_ENDPOINTS).permitAll()
                                .requestMatchers(HttpMethod.GET, "/api/v1/postings", "/api/v1/postings/*").permitAll()
                                .anyRequest().authenticated());

        // Google sign-in is only wired up when credentials are configured, so
        // the app (and tests) start cleanly without them.
        if (StringUtils.hasText(googleClientId) && StringUtils.hasText(googleClientSecret)) {
            http.oauth2Login(
                    oauth2 ->
                            oauth2.authorizationEndpoint(
                                            endpoint ->
                                                    endpoint.authorizationRequestRepository(
                                                            cookieAuthorizationRequestRepository))
                                    .successHandler(oAuth2LoginSuccessHandler)
                                    .failureHandler(
                                            new SimpleUrlAuthenticationFailureHandler(
                                                    frontendBaseUrl + "/login?error=oauth")));
        }

        http.addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(
            @Value("${peerwork.auth.frontend-base-url:http://localhost:5173}") String frontendBaseUrl) {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(frontendBaseUrl));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}

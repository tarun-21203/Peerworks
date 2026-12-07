package ca.dal.peerwork.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end auth flows against H2, covering every acceptance criterion of
 * US-01, US-02 and US-03.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender; // never send real email in tests

    @BeforeEach
    void clean() {
        passwordResetTokenRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    private MvcResult register(String email, String password) throws Exception {
        return mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "Test User",
                                                        "email", email,
                                                        "password", password))))
                .andReturn();
    }

    private String verificationToken() {
        var tokens = verificationTokenRepository.findAll();
        assertEquals(1, tokens.size());
        return tokens.get(0).getToken();
    }

    private String login(String email, String password) throws Exception {
        MvcResult result =
                mockMvc.perform(
                                post("/api/v1/auth/login")
                                        .contentType(APPLICATION_JSON)
                                        .content(
                                                objectMapper.writeValueAsString(
                                                        Map.of("email", email, "password", password))))
                        .andExpect(status().isOk())
                        .andReturn();
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        return body.get("accessToken").asText();
    }

    @Test
    void fullFlow_registerVerifyLoginMeLogout() throws Exception {
        // US-01 AC1: sign up with a Dal email creates an unverified account.
        assertEquals(201, register("student@dal.ca", "Str0ng!Pass1").getResponse().getStatus());
        User created = userRepository.findByEmail("student@dal.ca").orElseThrow();
        assertTrue(!created.isEmailVerified());

        // US-02 AC2: unverified accounts cannot log in.
        mockMvc.perform(
                        post("/api/v1/auth/login")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("email", "student@dal.ca", "password", "Str0ng!Pass1"))))
                .andExpect(status().isForbidden());

        // US-02 AC1: following the verification link verifies the email.
        mockMvc.perform(
                        post("/api/v1/auth/verify")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("token", verificationToken()))))
                .andExpect(status().isOk());
        assertTrue(userRepository.findByEmail("student@dal.ca").orElseThrow().isEmailVerified());

        // US-03 AC1: verified user logs in and receives a token.
        String token = login("student@dal.ca", "Str0ng!Pass1");

        // Authenticated requests work.
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("student@dal.ca"));

        // US-03 AC3: logout ends the session; the token stops working.
        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void registerRejectsNonDalEmail() throws Exception {
        // US-01 AC2
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "Test",
                                                        "email", "student@gmail.com",
                                                        "password", "Str0ng!Pass1"))))
                .andExpect(status().isBadRequest());
        assertTrue(userRepository.findAll().isEmpty());
    }

    @Test
    void registerRejectsWeakPassword() throws Exception {
        register("student@dal.ca", "weak");
        // validation failure -> 400, nothing persisted
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "Test",
                                                        "email", "other@dal.ca",
                                                        "password", "weak"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registerRejectsDuplicateEmail() throws Exception {
        // US-01 AC3
        assertEquals(201, register("student@dal.ca", "Str0ng!Pass1").getResponse().getStatus());
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "Test",
                                                        "email", "student@dal.ca",
                                                        "password", "Str0ng!Pass1"))))
                .andExpect(status().isConflict());
    }

    @Test
    void loginRejectsWrongPasswordWithoutRevealing() throws Exception {
        register("student@dal.ca", "Str0ng!Pass1");
        mockMvc.perform(
                        post("/api/v1/auth/verify")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("token", verificationToken()))))
                .andExpect(status().isOk());

        mockMvc.perform(
                        post("/api/v1/auth/login")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("email", "student@dal.ca", "password", "Wr0ng!Pass9"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password."));
    }

    @Test
    void verifyRejectsUnknownToken() throws Exception {
        // US-02: invalid links are rejected.
        mockMvc.perform(
                        post("/api/v1/auth/verify")
                                .contentType(APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("token", "does-not-exist"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resendVerificationIssuesFreshToken() throws Exception {
        // US-02 AC3
        register("student@dal.ca", "Str0ng!Pass1");
        String first = verificationToken();

        mockMvc.perform(
                        post("/api/v1/auth/resend-verification")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("email", "student@dal.ca"))))
                .andExpect(status().isOk());

        String second = verificationTokenRepository.findAll().stream()
                .filter(t -> !t.isConsumed())
                .findFirst()
                .orElseThrow()
                .getToken();
        assertTrue(!first.equals(second));

        // The old token no longer works.
        mockMvc.perform(
                        post("/api/v1/auth/verify")
                                .contentType(APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("token", first))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void protectedEndpointsRequireAuthentication() throws Exception {
        // US-03 AC2: no public access.
        mockMvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer bogus"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unverifiedUsersAreBlockedFromProtectedEndpoints() throws Exception {
        // US-02 AC2: verified login required before any page works.
        register("student@dal.ca", "Str0ng!Pass1");
        User unverified = userRepository.findByEmail("student@dal.ca").orElseThrow();
        String token = jwtService.generateToken(unverified).token();

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void forgotPasswordIsSilentForUnknownEmail() throws Exception {
        // No enumeration: unknown addresses get the same 200 response.
        mockMvc.perform(
                        post("/api/v1/auth/forgot-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("email", "nobody@dal.ca"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").exists());
        assertTrue(passwordResetTokenRepository.findAll().isEmpty());
    }

    @Test
    void fullPasswordResetFlow() throws Exception {
        // Register and verify, so login works with the old password.
        register("student@dal.ca", "Str0ng!Pass1");
        mockMvc.perform(
                        post("/api/v1/auth/verify")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("token", verificationToken()))))
                .andExpect(status().isOk());
        login("student@dal.ca", "Str0ng!Pass1");

        // Request a reset link.
        mockMvc.perform(
                        post("/api/v1/auth/forgot-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of("email", "student@dal.ca"))))
                .andExpect(status().isOk());
        var resets = passwordResetTokenRepository.findAll();
        assertEquals(1, resets.size());
        String resetToken = resets.get(0).getToken();

        // Reset with a weak password is rejected.
        mockMvc.perform(
                        post("/api/v1/auth/reset-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "token", resetToken,
                                                        "newPassword", "weak"))))
                .andExpect(status().isBadRequest());

        // Reset with a strong password works.
        mockMvc.perform(
                        post("/api/v1/auth/reset-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "token", resetToken,
                                                        "newPassword", "NewStr0ng!Pass"))))
                .andExpect(status().isOk());

        // Old password no longer works; new one does.
        mockMvc.perform(
                        post("/api/v1/auth/login")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "email", "student@dal.ca",
                                                        "password", "Str0ng!Pass1"))))
                .andExpect(status().isUnauthorized());
        login("student@dal.ca", "NewStr0ng!Pass");

        // The token is single-use.
        mockMvc.perform(
                        post("/api/v1/auth/reset-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "token", resetToken,
                                                        "newPassword", "Another1!Pass"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void resetPasswordRejectsUnknownToken() throws Exception {
        mockMvc.perform(
                        post("/api/v1/auth/reset-password")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "token", "no-such-token",
                                                        "newPassword", "NewStr0ng!Pass"))))
                .andExpect(status().isBadRequest());
    }

    // The users.name column holds 255 characters; a longer name used to fail with a 500.
    @Test
    void registerRejectsNameLongerThanTheColumn() throws Exception {
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "x".repeat(256),
                                                        "email", "student@dal.ca",
                                                        "password", "Str0ng!Pass1"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value("Name must be 255 characters or fewer"));
        assertTrue(userRepository.findAll().isEmpty());
    }
}

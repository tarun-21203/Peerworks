package ca.dal.peerwork.admin;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.tag.UserSkillRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/**
 * US-25: the admin area is protected. Administrators (seeded from the
 * backend, see V6) can enter; everyone else is denied.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminAccessIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired UserSkillRepository userSkillRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    @MockBean JavaMailSender mailSender; // registration sends mail; never real email in tests

    @BeforeEach
    void clean() {
        // The test database is shared with the other integration tests, so
        // rows that reference users must go first, in dependency order —
        // the same cleanup order the posting/profile tests use.
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userInterestRepository.deleteAll();
        userSkillRepository.deleteAll();
        profileRepository.deleteAll();
        interestRepository.deleteAll();
        skillRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    private String tokenFor(String email, Role role) {
        User user = new User("Test " + role, email, passwordEncoder.encode("Str0ng!Pass1"), role);
        user.setEmailVerified(true);
        userRepository.save(user);
        return jwtService.generateToken(user).token();
    }

    @Test
    void administratorCanEnterAdminArea() throws Exception {
        // US-25 AC1
        String token = tokenFor("admin@dal.ca", Role.ADMIN);
        mockMvc.perform(get("/api/v1/admin/access").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("admin@dal.ca"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }

    @Test
    void studentIsDeniedAdminArea() throws Exception {
        // US-25 AC2
        String token = tokenFor("student@dal.ca", Role.STUDENT);
        mockMvc.perform(get("/api/v1/admin/access").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousIsDeniedAdminArea() throws Exception {
        // US-25 AC2
        mockMvc.perform(get("/api/v1/admin/access")).andExpect(status().isUnauthorized());
    }

    @Test
    void registrationCannotCreateAdmin() throws Exception {
        // Nobody can register as an admin: the request has no role field, and
        // even a supplied one is ignored — new accounts are always STUDENT.
        mockMvc.perform(
                        post("/api/v1/auth/register")
                                .contentType(APPLICATION_JSON)
                                .content(
                                        objectMapper.writeValueAsString(
                                                Map.of(
                                                        "name", "Sneaky Student",
                                                        "email", "sneaky@dal.ca",
                                                        "password", "Str0ng!Pass1",
                                                        "role", "ADMIN"))))
                .andExpect(status().isCreated());
        assertEquals(Role.STUDENT, userRepository.findByEmail("sneaky@dal.ca").orElseThrow().getRole());
    }
}

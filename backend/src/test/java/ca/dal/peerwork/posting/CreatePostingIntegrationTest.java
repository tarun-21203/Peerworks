package ca.dal.peerwork.posting;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;

/** US-07 "Create a Posting": one test per acceptance criterion, plus the active-profile rule. */
@SpringBootTest
@AutoConfigureMockMvc
class CreatePostingIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;

    private String posterToken;
    private String otherStudentToken;
    private String noProfileToken;

    @BeforeEach
    void setup() {
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        profileRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        userRepository.deleteAll();

        posterToken = tokenFor(verifiedStudent("Sarah Chen", "sarah@dal.ca", true));
        otherStudentToken = tokenFor(verifiedStudent("John Doe", "john@dal.ca", true));
        noProfileToken = tokenFor(verifiedStudent("New Student", "new@dal.ca", false));
    }

    // AC1: a student with an active profile fills in every field and publishes -> posting is OPEN.
    @Test
    void createPosting_withAllFields_publishesOpenPosting() throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.title", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data.skillNeeded", is("Java")))
                .andExpect(jsonPath("$.data.status", is("OPEN")));

        assertEquals(1, postingRepository.count());
    }

    // AC2: missing skill needed, time commitment and compensation -> not published, each field named.
    @Test
    void createPosting_missingRequiredFields_isRejectedWithFieldErrors() throws Exception {
        CreatePostingRequest missingFields = new CreatePostingRequest(
                "Tutor for CSCI 2110",
                "Weekly help with data structures assignments.",
                "  ",
                "Tutoring",
                null,
                "PART_TIME",
                null);

        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingFields)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.skillNeeded", is("Skill needed is required")))
                .andExpect(jsonPath("$.fieldErrors.timeCommitment", is("Time commitment is required")))
                .andExpect(jsonPath("$.fieldErrors.compensation", is("Compensation is required")))
                .andExpect(jsonPath("$.fieldErrors.title").doesNotExist());

        assertEquals(0, postingRepository.count());
    }

    // AC3: a published posting shows up when another student browses.
    @Test
    void createPosting_isVisibleToOtherStudentsWhenBrowsing() throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/postings").header("Authorization", "Bearer " + otherStudentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data[0].posterName", is("Sarah Chen")));
    }

    // Active-profile rule: a verified student with no profile cannot publish.
    @Test
    void createPosting_withoutProfile_isForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + noProfileToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", is("Complete your profile before creating a posting.")));

        assertEquals(0, postingRepository.count());
    }

    private User verifiedStudent(String name, String email, boolean withProfile) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        if (withProfile) {
            profileRepository.save(new Profile(user, "Computer Science", "CS student"));
        }
        return user;
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    private CreatePostingRequest validRequest() {
        return new CreatePostingRequest(
                "Tutor for CSCI 2110",
                "Weekly help with data structures assignments.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                "PART_TIME",
                new BigDecimal("22.50"));
    }
}

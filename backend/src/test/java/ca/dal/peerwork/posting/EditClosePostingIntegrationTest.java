package ca.dal.peerwork.posting;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;

/** US-10 "Edit or Close My Posting": one test per acceptance criterion, plus who may edit or close. */
@SpringBootTest
@AutoConfigureMockMvc
class EditClosePostingIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;

    private String posterToken;
    private String otherStudentToken;
    private Posting posting;

    @BeforeEach
    void setup() {
        clean();
        User poster = student("Sarah Chen", "sarah@dal.ca");
        User otherStudent = student("John Doe", "john@dal.ca");
        posterToken = tokenFor(poster);
        otherStudentToken = tokenFor(otherStudent);

        posting = postingRepository.save(new Posting(
                poster,
                "Tutor for CSCI 2110",
                "Weekly help with data structures assignments.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));
    }

    // Other test classes share this H2 database, so leave it empty.
    @AfterEach
    void clean() {
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userInterestRepository.deleteAll();
        interestRepository.deleteAll();
        profileRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: the poster changes an open posting's details and saves -> the changes are saved.
    @Test
    void editPosting_byPoster_savesChanges() throws Exception {
        mockMvc.perform(put("/api/v1/postings/" + posting.getId())
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editedRequest())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title", is("Tutor for CSCI 2110 and 2100")))
                .andExpect(jsonPath("$.data.skillNeeded", is("Java, Python")))
                .andExpect(jsonPath("$.data.timeCommitment", is("5 hours/week")))
                .andExpect(jsonPath("$.data.status", is("OPEN")));

        Posting saved = postingRepository.findById(posting.getId()).orElseThrow();
        assertEquals("Tutor for CSCI 2110 and 2100", saved.getTitle());
        assertEquals(0, new BigDecimal("25.00").compareTo(saved.getCompensation()));
    }

    // AC1: the required fields still apply when editing.
    @Test
    void editPosting_missingRequiredFields_isRejectedWithFieldErrors() throws Exception {
        CreatePostingRequest missingFields = new CreatePostingRequest(
                "Tutor for CSCI 2110", "Weekly help.", "", "Tutoring", " ", "PART_TIME", null);

        mockMvc.perform(put("/api/v1/postings/" + posting.getId())
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingFields)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.skillNeeded", is("Skill needed is required")))
                .andExpect(jsonPath("$.fieldErrors.timeCommitment", is("Time commitment is required")))
                .andExpect(jsonPath("$.fieldErrors.compensation", is("Compensation is required")));

        assertEquals("3 hrs/week", postingRepository.findById(posting.getId()).orElseThrow().getTimeCommitment());
    }

    // AC2: closing a posting removes it from the discovery feed.
    @Test
    void closePosting_byPoster_removesItFromTheFeed() throws Exception {
        mockMvc.perform(post("/api/v1/postings/" + posting.getId() + "/close")
                        .header("Authorization", "Bearer " + posterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("CLOSED")));

        mockMvc.perform(get("/api/v1/postings").header("Authorization", "Bearer " + otherStudentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    // AC3: a closed posting takes no applications.
    @Test
    void applyToClosedPosting_isRefused() throws Exception {
        posting.setStatus(PostingStatus.CLOSED);
        postingRepository.save(posting);

        mockMvc.perform(post("/api/v1/postings/" + posting.getId() + "/applications")
                        .header("Authorization", "Bearer " + otherStudentToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "I can help."))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("This posting is no longer open for applications.")));

        assertEquals(0, applicationRepository.count());
    }

    // A closed posting can no longer be edited.
    @Test
    void editPosting_whenClosed_isRefused() throws Exception {
        posting.setStatus(PostingStatus.CLOSED);
        postingRepository.save(posting);

        mockMvc.perform(put("/api/v1/postings/" + posting.getId())
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editedRequest())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("Only open postings can be edited.")));
    }

    // Only the poster may edit or close their posting.
    @Test
    void editOrClose_byAnotherStudent_isForbidden() throws Exception {
        mockMvc.perform(put("/api/v1/postings/" + posting.getId())
                        .header("Authorization", "Bearer " + otherStudentToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editedRequest())))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/postings/" + posting.getId() + "/close")
                        .header("Authorization", "Bearer " + otherStudentToken))
                .andExpect(status().isForbidden());

        Posting unchanged = postingRepository.findById(posting.getId()).orElseThrow();
        assertEquals("Tutor for CSCI 2110", unchanged.getTitle());
        assertEquals(PostingStatus.OPEN, unchanged.getStatus());
    }

    @Test
    void editPosting_unknownPosting_isNotFound() throws Exception {
        mockMvc.perform(put("/api/v1/postings/999999")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(editedRequest())))
                .andExpect(status().isNotFound());
    }

    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        profileRepository.save(new Profile(user, "Computer Science", null));
        return user;
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    private CreatePostingRequest editedRequest() {
        return new CreatePostingRequest(
                "Tutor for CSCI 2110 and 2100",
                "Weekly help with data structures and discrete maths.",
                "Java, Python",
                "Tutoring",
                "5 hours/week",
                "PART_TIME",
                new BigDecimal("25.00"));
    }
}

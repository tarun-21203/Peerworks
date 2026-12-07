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
import ca.dal.peerwork.tag.Interest;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.UserInterest;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
    @Autowired InterestRepository interestRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;

    private Interest tutoring;
    private String posterToken;
    private String otherStudentToken;
    private String noProfileToken;
    private String noInterestToken;

    @BeforeEach
    void setup() {
        clean();
        tutoring = interestRepository.save(new Interest("Tutoring"));

        posterToken = tokenFor(student("Sarah Chen", "sarah@dal.ca", "Computer Science", true));
        otherStudentToken = tokenFor(student("John Doe", "john@dal.ca", "Informatics", true));
        noProfileToken = tokenFor(student("New Student", "new@dal.ca", null, false));
        noInterestToken = tokenFor(student("Half Done", "half@dal.ca", "Design", false));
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

    // Active-profile rule (US-04 AC3): a verified student with no profile cannot publish.
    @Test
    void createPosting_withoutProfile_isForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + noProfileToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message", is("Please complete your profile first.")));

        assertEquals(0, postingRepository.count());
    }

    // Active-profile rule (US-04 AC3): a profile with a department but no interest is not active yet.
    @Test
    void createPosting_withProfileButNoInterest_isForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + noInterestToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validRequest())))
                .andExpect(status().isForbidden());

        assertEquals(0, postingRepository.count());
    }

    /** A verified student; a department creates a profile, and withInterest makes it active. */
    private User student(String name, String email, String department, boolean withInterest) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        if (department != null) {
            profileRepository.save(new Profile(user, department, null));
        }
        if (withInterest) {
            userInterestRepository.save(new UserInterest(user.getId(), tutoring));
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
                "3 hours/week",
                "PART_TIME",
                new BigDecimal("22.50"));
    }

    private CreatePostingRequest requestWith(
            String title, String description, String skill, String domain, String time, String type, String pay) {
        BigDecimal compensation = pay == null ? null : new BigDecimal(pay);
        return new CreatePostingRequest(title, description, skill, domain, time, type, compensation);
    }

    private void expectRejected(CreatePostingRequest request, String field, String message) throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors." + field, is(message)));
        assertEquals(0, postingRepository.count());
    }

    private void expectPublished(CreatePostingRequest request) throws Exception {
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }

    // Time commitment is a number of hours with its unit: hours/week, or hours total for a one-time job.
    @ParameterizedTest
    @ValueSource(strings = {"hiiq", "ten hours/week", "3 hrs/week", "0 hours/week", "169 hours/week", "10", "-5 hours/week"})
    void createPosting_withTimeCommitmentThatIsNotHours_isRejected(String time) throws Exception {
        expectRejected(
                requestWith("Tutor", "Weekly help.", "Java", "Tutoring", time, "PART_TIME", "20"),
                "timeCommitment",
                "Enter the hours as a number from 1 to 168");
    }

    @ParameterizedTest
    @ValueSource(strings = {"1 hour/week", "10 hours/week", "168 hours/week", "6 hours total"})
    void createPosting_withHoursAndUnit_isPublished(String time) throws Exception {
        expectPublished(requestWith("Tutor", "Weekly help.", "Java", "Tutoring", time, "PART_TIME", "20"));
    }

    @Test
    void createPosting_withTitleLongerThanTheColumn_isRejected() throws Exception {
        expectRejected(
                requestWith("x".repeat(256), "Weekly help.", "Java", "Tutoring", "3 hours/week", "PART_TIME", "20"),
                "title",
                "Title must be 255 characters or fewer");
    }

    @Test
    void createPosting_withSkillLongerThanTheColumn_isRejected() throws Exception {
        expectRejected(
                requestWith("Tutor", "Weekly help.", "x".repeat(256), "Tutoring", "3 hours/week", "PART_TIME", "20"),
                "skillNeeded",
                "Skill needed must be 255 characters or fewer");
    }

    @Test
    void createPosting_withVeryLongDescription_isRejected() throws Exception {
        expectRejected(
                requestWith("Tutor", "x".repeat(5001), "Java", "Tutoring", "3 hours/week", "PART_TIME", "20"),
                "description",
                "Description must be 5000 characters or fewer");
    }

    @Test
    void createPosting_withDomainNotInTheList_isRejected() throws Exception {
        expectRejected(
                requestWith("Tutor", "Weekly help.", "Java", "Cooking", "3 hours/week", "PART_TIME", "20"),
                "domain",
                "Choose a domain from the list");
    }

    // An unknown commitment type used to be stored silently as PART_TIME.
    @Test
    void createPosting_withUnknownCommitmentType_isRejected() throws Exception {
        expectRejected(
                requestWith("Tutor", "Weekly help.", "Java", "Tutoring", "3 hours/week", "WEEKENDS", "20"),
                "commitmentType",
                "Choose part-time, flexible or one-time");
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-5", "0.001", "22.505", "100000000"})
    void createPosting_withCompensationOutOfRange_isRejected(String pay) throws Exception {
        CreatePostingRequest request =
                requestWith("Tutor", "Weekly help.", "Java", "Tutoring", "3 hours/week", "PART_TIME", pay);
        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.compensation").exists());
        assertEquals(0, postingRepository.count());
    }
}

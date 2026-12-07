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

@SpringBootTest
@AutoConfigureMockMvc
class PostingControllerIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired ca.dal.peerwork.user.VerificationTokenRepository verificationTokenRepository;
    @Autowired ca.dal.peerwork.user.PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired ca.dal.peerwork.tag.InterestRepository interestRepository;
    @Autowired ca.dal.peerwork.tag.UserInterestRepository userInterestRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;

    private User poster;
    private User applicant;
    private String posterToken;
    private String applicantToken;
    private Posting testPosting;

    @BeforeEach
    void setup() {
        clean();

        poster = new User("Sarah Chen", "sarah@dal.ca", "hash", Role.STUDENT);
        poster.setEmailVerified(true);
        poster = userRepository.save(poster);
        profileRepository.save(new Profile(poster, "Computer Science", "CS Student"));
        // An active profile (US-04 AC3) also needs an interest; required to publish (US-07).
        ca.dal.peerwork.tag.Interest software =
                interestRepository.save(new ca.dal.peerwork.tag.Interest("Software"));
        userInterestRepository.save(new ca.dal.peerwork.tag.UserInterest(poster.getId(), software));
        posterToken = jwtService.generateToken(poster).token();

        applicant = new User("John Doe", "john@dal.ca", "hash", Role.STUDENT);
        applicant.setEmailVerified(true);
        applicant = userRepository.save(applicant);
        profileRepository.save(new Profile(applicant, "Informatics", "Informatics student"));
        applicantToken = jwtService.generateToken(applicant).token();

        testPosting = new Posting(
                poster,
                "Website Development Help",
                "Building a responsive React website.",
                "React",
                "Software",
                "10 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        testPosting = postingRepository.save(testPosting);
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

    @Test
    void getOpenPostings_returnsList() throws Exception {
        mockMvc.perform(get("/api/v1/postings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title", is("Website Development Help")))
                .andExpect(jsonPath("$.data[0].posterDepartment", is("Computer Science")));
    }

    @Test
    void getOpenPostings_hidesFilledAndClosedPostings() throws Exception {
        Posting filledPosting = new Posting(
                poster,
                "Filled posting",
                "This posting already has enough applicants.",
                "Java",
                "Software",
                "5 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("15.00"));
        filledPosting.setStatus(PostingStatus.FILLED);
        postingRepository.save(filledPosting);

        Posting closedPosting = new Posting(
                poster,
                "Closed posting",
                "This posting is no longer available.",
                "Python",
                "Software",
                "5 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("15.00"));
        closedPosting.setStatus(PostingStatus.CLOSED);
        postingRepository.save(closedPosting);

        mockMvc.perform(get("/api/v1/postings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title", is("Website Development Help")));
    }

    @Test
    void getOpenPostings_filtersByDomain() throws Exception {
        mockMvc.perform(get("/api/v1/postings").param("domain", "Software"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)));

        mockMvc.perform(get("/api/v1/postings").param("domain", "Design"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void getOpenPostings_filtersByCommitmentType() throws Exception {
        mockMvc.perform(get("/api/v1/postings").param("commitmentType", "PART_TIME"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)));

        mockMvc.perform(get("/api/v1/postings").param("commitmentType", "ONE_TIME"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void getOpenPostings_searchesByKeyword() throws Exception {
        mockMvc.perform(get("/api/v1/postings").param("q", "React"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)));

        mockMvc.perform(get("/api/v1/postings").param("q", "Python"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void getPostingById_returnsDetails() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + testPosting.getId())
                        .header("Authorization", "Bearer " + applicantToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.title", is("Website Development Help")))
                .andExpect(jsonPath("$.data.posterName", is("Sarah Chen")))
                .andExpect(jsonPath("$.data.hasApplied", is(false)))
                .andExpect(jsonPath("$.data.isOwner", is(false)));
    }

    @Test
    void createPosting_success() throws Exception {
        CreatePostingRequest request = new CreatePostingRequest(
                "Data Analysis Project",
                "Help clean and analyze dataset.",
                "Python",
                "Data Science",
                "5 hours/week",
                "PART_TIME",
                new BigDecimal("25.00"));

        mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.title", is("Data Analysis Project")))
                .andExpect(jsonPath("$.data.isOwner", is(true)));
    }

    @Test
    void applyToPosting_success() throws Exception {
        mockMvc.perform(post("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + applicantToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "I have React experience."))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.shortNote", is("I have React experience.")));

        // Verify application saved
        assertEquals(1, applicationRepository.count());

        // Verify notification sent to poster
        assertEquals(1, notificationRepository.count());
    }

    @Test
    void getPostingApplications_includesApplicantProfileDetailsForPoster() throws Exception {
        ca.dal.peerwork.tag.Interest interest =
                interestRepository.save(new ca.dal.peerwork.tag.Interest("Interaction Design"));
        userInterestRepository.save(new ca.dal.peerwork.tag.UserInterest(applicant.getId(), interest));

        mockMvc.perform(post("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + applicantToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "I enjoy user research."))))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + posterToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].applicantName", is("John Doe")))
                .andExpect(jsonPath("$.data[0].applicantDepartment", is("Informatics")))
                .andExpect(jsonPath("$.data[0].applicantBio", is("Informatics student")))
                .andExpect(jsonPath("$.data[0].applicantInterests", hasSize(1)))
                .andExpect(jsonPath("$.data[0].applicantInterests[0].name", is("Interaction Design")))
                .andExpect(jsonPath("$.data[0].shortNote", is("I enjoy user research.")));
    }

    @Test
    void getPostingApplications_forbiddenForNonPoster() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + applicantToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void applyToPosting_posterCannotApplyToOwnPosting() throws Exception {
        mockMvc.perform(post("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + posterToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "Self apply."))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void applyToPosting_duplicateApplicationRejected() throws Exception {
        mockMvc.perform(post("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + applicantToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "First note."))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/postings/" + testPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + applicantToken)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("shortNote", "Second note."))))
                .andExpect(status().isConflict());
    }
}

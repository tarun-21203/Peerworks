package ca.dal.peerwork.posting;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.notification.NotificationRepository;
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
import java.math.BigDecimal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;

/** US-13: the feed defaults to the student's profile interests and can be widened again. */
@SpringBootTest
@AutoConfigureMockMvc
class InterestFeedIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;

    private User poster;
    private String studentToken;
    private String noInterestToken;

    @BeforeEach
    void setup() {
        clean();

        Interest design = interestRepository.save(new Interest("Design"));
        Interest dataScience = interestRepository.save(new Interest("Data Science"));
        interestRepository.save(new Interest("Software"));

        poster = saveStudent("Sarah Chen", "sarah@dal.ca");

        User student = saveStudent("John Doe", "john@dal.ca");
        userInterestRepository.save(new UserInterest(student.getId(), design));
        userInterestRepository.save(new UserInterest(student.getId(), dataScience));
        studentToken = jwtService.generateToken(student).token();

        User noInterests = saveStudent("Amy Lee", "amy@dal.ca");
        noInterestToken = jwtService.generateToken(noInterests).token();

        savePosting("React website", "Software", PostingStatus.OPEN);
        savePosting("Logo refresh", "Design", PostingStatus.OPEN);
        // Lower-case domain checks that matching ignores case.
        savePosting("Survey analysis", "data science", PostingStatus.OPEN);
        savePosting("Old poster design", "Design", PostingStatus.CLOSED);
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
    void matchInterests_returnsOnlyOpenPostingsInMyInterestDomains() throws Exception {
        mockMvc.perform(get("/api/v1/postings")
                        .param("matchInterests", "true")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[*].title", containsInAnyOrder("Logo refresh", "Survey analysis")));
    }

    @Test
    void matchInterestsFalse_returnsAllOpenPostings() throws Exception {
        mockMvc.perform(get("/api/v1/postings")
                        .param("matchInterests", "false")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    void withoutMatchInterests_returnsAllOpenPostings() throws Exception {
        mockMvc.perform(get("/api/v1/postings").header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    void matchInterests_studentWithoutInterests_seesAllOpenPostings() throws Exception {
        mockMvc.perform(get("/api/v1/postings")
                        .param("matchInterests", "true")
                        .header("Authorization", "Bearer " + noInterestToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    void matchInterests_anonymous_seesAllOpenPostings() throws Exception {
        mockMvc.perform(get("/api/v1/postings").param("matchInterests", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(3)));
    }

    @Test
    void explicitDomain_overridesInterests() throws Exception {
        mockMvc.perform(get("/api/v1/postings")
                        .param("matchInterests", "true")
                        .param("domain", "Software")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title", is("React website")));
    }

    @Test
    void search_combinesWithInterestFilter() throws Exception {
        mockMvc.perform(get("/api/v1/postings")
                        .param("matchInterests", "true")
                        .param("q", "logo")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title", is("Logo refresh")));
    }

    @Test
    void invalidMatchInterestsValue_isBadRequest() throws Exception {
        mockMvc.perform(get("/api/v1/postings").param("matchInterests", "maybe"))
                .andExpect(status().isBadRequest());
    }

    private User saveStudent(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        profileRepository.save(new Profile(user, "Computer Science", "Student"));
        return user;
    }

    private void savePosting(String title, String domain, PostingStatus status) {
        Posting posting = new Posting(
                poster,
                title,
                title + " description",
                "Skill",
                domain,
                "5 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("15.00"));
        posting.setStatus(status);
        postingRepository.save(posting);
    }
}

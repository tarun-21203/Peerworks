package ca.dal.peerwork.posting;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.NotificationRepository;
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

/** US-09 "View My Postings": the poster's list with status and applicants, and who may see them. */
@SpringBootTest
@AutoConfigureMockMvc
class MyPostingsIntegrationTest {

    @Autowired MockMvc mockMvc;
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

    private User poster;
    private User applicantOne;
    private User applicantTwo;
    private Posting tutoringPosting;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca", "Computer Science");
        applicantOne = student("John Doe", "john@dal.ca", "Informatics");
        applicantTwo = student("Priya Nair", "priya@dal.ca", "Data Science");

        tutoringPosting = posting(poster, "Tutor for CSCI 2110", PostingStatus.OPEN);
        Posting filledPosting = posting(poster, "Poster design help", PostingStatus.FILLED);
        posting(applicantOne, "Someone else's posting", PostingStatus.OPEN);

        Application reviewed = new Application(tutoringPosting, applicantOne, "I TA'd CSCI 2110.");
        reviewed.setStatus(ApplicationStatus.ACCEPTED);
        applicationRepository.save(reviewed);
        applicationRepository.save(new Application(tutoringPosting, applicantTwo, "Happy to help weekly."));
        applicationRepository.save(new Application(filledPosting, applicantOne, "Earlier application."));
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

    // AC1: I see each of my postings with its status, how many applied and how many are still to review.
    @Test
    void myPostings_listsOnlyMyPostingsWithStatusAndCounts() throws Exception {
        mockMvc.perform(get("/api/v1/postings/my").header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[*].title", containsInAnyOrder("Tutor for CSCI 2110", "Poster design help")))
                .andExpect(jsonPath("$.data[?(@.title == 'Tutor for CSCI 2110')].status", contains("OPEN")))
                .andExpect(jsonPath("$.data[?(@.title == 'Tutor for CSCI 2110')].applicantCount", contains(2)))
                .andExpect(jsonPath("$.data[?(@.title == 'Tutor for CSCI 2110')].toReviewCount", contains(1)))
                .andExpect(jsonPath("$.data[?(@.title == 'Poster design help')].status", contains("FILLED")))
                .andExpect(jsonPath("$.data[?(@.title == 'Poster design help')].applicantCount", contains(1)))
                .andExpect(jsonPath("$.data[?(@.title == 'Poster design help')].toReviewCount", contains(1)));
    }

    // AC3: a student who has not created any postings gets an empty list.
    @Test
    void myPostings_withNoPostings_returnsEmptyList() throws Exception {
        mockMvc.perform(get("/api/v1/postings/my").header("Authorization", "Bearer " + tokenFor(applicantTwo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void myPostings_withoutLogin_isUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/postings/my")).andExpect(status().isUnauthorized());
    }

    // AC2: reviewing applicants for one of my postings lists who applied and their notes.
    @Test
    void postingApplicants_owner_seesEachApplicant() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + tutoringPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[*].applicantName", containsInAnyOrder("John Doe", "Priya Nair")))
                .andExpect(jsonPath("$.data[?(@.applicantName == 'John Doe')].shortNote", contains("I TA'd CSCI 2110.")));
    }

    // Applicants are private to the poster: another student is refused.
    @Test
    void postingApplicants_otherStudent_isForbidden() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + tutoringPosting.getId() + "/applications")
                        .header("Authorization", "Bearer " + tokenFor(applicantOne)))
                .andExpect(status().isForbidden());
    }

    private User student(String name, String email, String department) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        profileRepository.save(new Profile(user, department, null));
        return user;
    }

    private Posting posting(User owner, String title, PostingStatus status) {
        Posting posting = new Posting(
                owner,
                title,
                "Details for " + title,
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        posting.setStatus(status);
        return postingRepository.save(posting);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }
}

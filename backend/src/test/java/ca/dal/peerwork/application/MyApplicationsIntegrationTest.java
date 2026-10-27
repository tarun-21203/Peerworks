package ca.dal.peerwork.application;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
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
import java.sql.Timestamp;
import java.time.Instant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** US-15: an applicant sees each application's status, and the poster's contact once accepted. */
@SpringBootTest
@AutoConfigureMockMvc
class MyApplicationsIntegrationTest {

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
    @Autowired JdbcTemplate jdbcTemplate;

    private User applicant;
    private User otherApplicant;

    @BeforeEach
    void setup() {
        clean();
        User poster = student("Sarah Chen", "sarah@dal.ca");
        applicant = student("John Doe", "john@dal.ca");
        otherApplicant = student("Priya Nair", "priya@dal.ca");

        apply(posting(poster, "Pending job"), applicant, ApplicationStatus.PENDING, "2026-10-01T10:00:00Z");
        apply(posting(poster, "Accepted job"), applicant, ApplicationStatus.ACCEPTED, "2026-10-03T10:00:00Z");
        apply(posting(poster, "Declined job"), applicant, ApplicationStatus.DECLINED, "2026-10-02T10:00:00Z");
        apply(posting(poster, "Someone else's job"), otherApplicant, ApplicationStatus.ACCEPTED, "2026-10-04T10:00:00Z");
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
    void myApplications_listsOnlyMineNewestFirstWithStatus() throws Exception {
        mockMvc.perform(get("/api/v1/applications/my").header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(3)))
                .andExpect(jsonPath("$.data[0].postingTitle", is("Accepted job")))
                .andExpect(jsonPath("$.data[0].status", is("ACCEPTED")))
                .andExpect(jsonPath("$.data[1].postingTitle", is("Declined job")))
                .andExpect(jsonPath("$.data[1].status", is("DECLINED")))
                .andExpect(jsonPath("$.data[2].postingTitle", is("Pending job")))
                .andExpect(jsonPath("$.data[2].status", is("PENDING")));
    }

    @Test
    void acceptedApplication_showsPosterContact() throws Exception {
        mockMvc.perform(get("/api/v1/applications/my").header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(jsonPath("$.data[0].posterName", is("Sarah Chen")))
                .andExpect(jsonPath("$.data[0].posterEmail", is("sarah@dal.ca")));
    }

    @Test
    void declinedAndPendingApplications_hidePosterContact() throws Exception {
        mockMvc.perform(get("/api/v1/applications/my").header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(jsonPath("$.data[1].posterEmail", nullValue()))
                .andExpect(jsonPath("$.data[2].posterEmail", nullValue()));
    }

    @Test
    void myApplications_withoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/applications/my")).andExpect(status().isUnauthorized());
    }

    private Posting posting(User poster, String title) {
        return postingRepository.save(new Posting(
                poster, title, title + " description", "Java", "Software",
                "3 hrs/week", CommitmentType.PART_TIME, new BigDecimal("20.00")));
    }

    private void apply(Posting posting, User who, ApplicationStatus status, String createdAt) {
        Application application = new Application(posting, who, "Note for " + posting.getTitle());
        application.setStatus(status);
        application = applicationRepository.save(application);
        // createdAt is not updatable through JPA, so pin it in SQL to make the order deterministic.
        jdbcTemplate.update("UPDATE applications SET created_at = ? WHERE id = ?",
                Timestamp.from(Instant.parse(createdAt)), application.getId());
    }

    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }
}

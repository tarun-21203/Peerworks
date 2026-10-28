package ca.dal.peerwork.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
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
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/**
 * US-28 (TDD, test-first): an administrator can see an overview of users,
 * posts and matches. Matches are ACCEPTED applications only, and the counts
 * are computed live on each request. The endpoint sits behind the same
 * /api/v1/admin/** role rule as US-25, so students and anonymous callers are
 * denied.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminOverviewIntegrationTest {

    @Autowired MockMvc mockMvc;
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

    @BeforeEach
    void clean() {
        // Same FK-order cleanup as the other integration tests: the shared
        // test database holds rows from every test class.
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

    private User saveUser(String email, Role role) {
        User user = new User("Test " + role, email, passwordEncoder.encode("Str0ng!Pass1"), role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    private Posting savePosting(User poster, String title) {
        Posting posting =
                new Posting(
                        poster,
                        title,
                        "Description for " + title,
                        "Tutoring",
                        "Computer Science",
                        "5 hrs/week",
                        CommitmentType.PART_TIME,
                        new BigDecimal("20.00"));
        return postingRepository.save(posting);
    }

    private void saveApplication(Posting posting, User applicant, ApplicationStatus status) {
        Application application = new Application(posting, applicant, "I would like to apply.");
        application.setStatus(status);
        applicationRepository.save(application);
    }

    @Test
    void adminSeesOverviewCountsWithAcceptedOnlyMatches() throws Exception {
        // US-28: users, posts and matches (matches = ACCEPTED applications).
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        User otherApplicant = saveUser("other@dal.ca", Role.STUDENT);
        Posting first = savePosting(poster, "First posting");
        Posting second = savePosting(poster, "Second posting");
        saveApplication(first, applicant, ApplicationStatus.ACCEPTED);
        saveApplication(second, applicant, ApplicationStatus.PENDING);
        saveApplication(second, otherApplicant, ApplicationStatus.DECLINED);

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCount").value(4))
                .andExpect(jsonPath("$.postingCount").value(2))
                .andExpect(jsonPath("$.matchCount").value(1));
    }

    @Test
    void emptyDatabaseReturnsZeroCounts() throws Exception {
        // US-28 border case: no posts, no applications.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCount").value(1))
                .andExpect(jsonPath("$.postingCount").value(0))
                .andExpect(jsonPath("$.matchCount").value(0));
    }

    @Test
    void countsMoveLiveAfterPostingAndAcceptance() throws Exception {
        // US-28: counts are computed on each request, nothing cached goes stale.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(jsonPath("$.postingCount").value(0))
                .andExpect(jsonPath("$.matchCount").value(0));

        Posting posting = savePosting(poster, "New posting");
        saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(get("/api/v1/admin/overview").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(jsonPath("$.postingCount").value(1))
                .andExpect(jsonPath("$.matchCount").value(1));
    }

    @Test
    void studentCannotSeeOverview() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);
        mockMvc.perform(
                        get("/api/v1/admin/overview").header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotSeeOverview() throws Exception {
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());
    }
}

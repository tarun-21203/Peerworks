package ca.dal.peerwork.admin;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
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
 * US-26: an administrator can view all users and open a user to see their
 * posts. The endpoints sit behind the same /api/v1/admin/** role rule as
 * US-25, so students and anonymous callers are denied.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminUsersIntegrationTest {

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

    private void savePosting(User poster, String title, PostingStatus status) {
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
        posting.setStatus(status);
        postingRepository.save(posting);
    }

    @Test
    void adminListsAllUsers() throws Exception {
        // US-26 AC1
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        saveUser("one@dal.ca", Role.STUDENT);
        saveUser("two@dal.ca", Role.STUDENT);

        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[*].email", hasItem("one@dal.ca")))
                .andExpect(jsonPath("$[*].email", hasItem("two@dal.ca")))
                .andExpect(jsonPath("$[0].passwordHash").doesNotExist());
    }

    @Test
    void studentCannotListUsers() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);
        mockMvc.perform(
                        get("/api/v1/admin/users").header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotListUsers() throws Exception {
        mockMvc.perform(get("/api/v1/admin/users")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminSeesOnlyThatUsersPostingsInAllStatuses() throws Exception {
        // US-26 AC2
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User other = saveUser("other@dal.ca", Role.STUDENT);
        savePosting(poster, "Open posting", PostingStatus.OPEN);
        savePosting(poster, "Closed posting", PostingStatus.CLOSED);
        savePosting(other, "Someone else's posting", PostingStatus.OPEN);

        mockMvc.perform(
                        get("/api/v1/admin/users/" + poster.getId() + "/postings")
                                .header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[*].title", hasItem("Open posting")))
                .andExpect(jsonPath("$[*].title", hasItem("Closed posting")))
                .andExpect(jsonPath("$[*].status", hasItem("CLOSED")));
    }

    @Test
    void unknownUserPostingsReturns404() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        mockMvc.perform(
                        get("/api/v1/admin/users/999999/postings")
                                .header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isNotFound());
    }

    @Test
    void studentCannotSeeUserPostings() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);
        mockMvc.perform(
                        get("/api/v1/admin/users/" + student.getId() + "/postings")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isForbidden());
    }
}

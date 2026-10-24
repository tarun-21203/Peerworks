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
 * US-27: an administrator can view all posts as students see them, in every
 * status, and sees no edit or delete options (those stay owner-gated on the
 * shared posting details page). The list endpoint sits behind the same
 * /api/v1/admin/** role rule as US-25.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminPostingsIntegrationTest {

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

    private Posting savePosting(User poster, String title, PostingStatus status) {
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
        return postingRepository.save(posting);
    }

    @Test
    void adminListsAllPostingsAcrossUsersAndStatuses() throws Exception {
        // US-27 AC1
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User posterA = saveUser("poster-a@dal.ca", Role.STUDENT);
        User posterB = saveUser("poster-b@dal.ca", Role.STUDENT);
        savePosting(posterA, "Open posting", PostingStatus.OPEN);
        savePosting(posterA, "Filled posting", PostingStatus.FILLED);
        savePosting(posterB, "Closed posting", PostingStatus.CLOSED);

        mockMvc.perform(
                        get("/api/v1/admin/postings").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(3)))
                .andExpect(jsonPath("$[*].status", hasItem("OPEN")))
                .andExpect(jsonPath("$[*].status", hasItem("FILLED")))
                .andExpect(jsonPath("$[*].status", hasItem("CLOSED")))
                .andExpect(jsonPath("$[*].posterName", hasItem("Test STUDENT")));
    }

    @Test
    void adminSeesEmptyListWhenNoPostingsExist() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        mockMvc.perform(
                        get("/api/v1/admin/postings").header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void studentCannotListAllPostings() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);
        mockMvc.perform(
                        get("/api/v1/admin/postings")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotListAllPostings() throws Exception {
        mockMvc.perform(get("/api/v1/admin/postings")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminViewingOthersPostIsNotTheOwner() throws Exception {
        // US-27 AC3: the shared details page gates edit/close on ownership,
        // so an administrator viewing someone else's post is not the owner.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, "Someone's posting", PostingStatus.OPEN);

        mockMvc.perform(
                        get("/api/v1/postings/" + posting.getId())
                                .header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isOk())
                // Student posting endpoints wrap the payload in the ApiResponse envelope.
                .andExpect(jsonPath("$.data.isOwner").value(false));
    }
}

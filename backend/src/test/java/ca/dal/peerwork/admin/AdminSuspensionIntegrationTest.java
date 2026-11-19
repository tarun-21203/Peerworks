package ca.dal.peerwork.admin;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasItems;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * US-46: an administrator suspends a user with a short reason and can
 * reinstate them later. A suspended user cannot log in or keep using an
 * existing session, is told to contact an administrator, and their open
 * postings leave the feed until they are reinstated.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminSuspensionIntegrationTest {

    private static final String PASSWORD = "Str0ng!Pass1";
    private static final String SUSPENDED_MESSAGE =
            "Your account has been suspended. Please contact admin.";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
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
        User user = new User("Test " + role, email, passwordEncoder.encode(PASSWORD), role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user).token();
    }

    private void saveOpenPosting(User poster, String title) {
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
        posting.setStatus(PostingStatus.OPEN);
        postingRepository.save(posting);
    }

    private ResultActions suspend(User admin, Long userId, String reason) throws Exception {
        return mockMvc.perform(
                post("/api/v1/admin/users/" + userId + "/suspend")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", reason))));
    }

    private ResultActions reinstate(User admin, Long userId) throws Exception {
        return mockMvc.perform(
                post("/api/v1/admin/users/" + userId + "/reinstate")
                        .header("Authorization", bearer(admin)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(
                post("/api/v1/auth/login")
                        .contentType(APPLICATION_JSON)
                        .content(
                                objectMapper.writeValueAsString(
                                        Map.of("email", email, "password", password))));
    }

    @Test
    void adminSuspendsStudentWithReason() throws Exception {
        // US-46 AC1
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);

        suspend(admin, student.getId(), "Spam postings")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suspended").value(true))
                .andExpect(jsonPath("$.suspendedAt").isNotEmpty())
                .andExpect(jsonPath("$.suspensionReason").value("Spam postings"));

        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.email == 'student@dal.ca')].suspended").value(hasItem(true)))
                .andExpect(jsonPath("$[?(@.email == 'admin@dal.ca')].suspended").value(hasItem(false)));
    }

    @Test
    void suspendWithoutReasonIsRejected() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);

        suspend(admin, student.getId(), "   ").andExpect(status().isBadRequest());
    }

    @Test
    void suspendWithReasonOver500CharactersIsRejected() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);

        suspend(admin, student.getId(), "x".repeat(501)).andExpect(status().isBadRequest());
    }

    @Test
    void suspendedUserCannotLogInAndIsToldToContactAdmins() throws Exception {
        // US-46 AC1 and AC2: every administrator's email comes back so the
        // login popup can list who to contact.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        saveUser("second.admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        login("student@dal.ca", PASSWORD)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"))
                .andExpect(jsonPath("$.message").value(SUSPENDED_MESSAGE))
                .andExpect(jsonPath("$.adminEmails", hasSize(2)))
                .andExpect(jsonPath("$.adminEmails", hasItems("admin@dal.ca", "second.admin@dal.ca")))
                .andExpect(jsonPath("$.reason").value("Spam postings"))
                .andExpect(jsonPath("$.accessToken").doesNotExist());
    }

    @Test
    void suspendedUserWithWrongPasswordGetsTheUsualLoginError() throws Exception {
        // Suspension is only revealed after the password is correct.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        login("student@dal.ca", "Wr0ng!Pass1")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").doesNotExist())
                .andExpect(jsonPath("$.adminEmails").doesNotExist())
                .andExpect(jsonPath("$.reason").doesNotExist());
    }

    @Test
    void suspendedSessionIsBlockedOnItsNextRequest() throws Exception {
        // A user who is logged in when suspended loses access straight away.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        String studentToken = bearer(student);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/postings/my").header("Authorization", studentToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"))
                .andExpect(jsonPath("$.message").value(SUSPENDED_MESSAGE))
                .andExpect(jsonPath("$.adminEmails", hasItem("admin@dal.ca")))
                .andExpect(jsonPath("$.reason").value("Spam postings"));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", studentToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));
    }

    @Test
    void suspendedSessionCanStillReadNotificationsAndLogOut() throws Exception {
        // The suspended user lands on the notifications page, reads the
        // suspension notification, then logs out from the popup.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        String studentToken = bearer(student);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", studentToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type").value("ACCOUNT_SUSPENDED"))
                .andExpect(jsonPath("$.data[0].message").value(SUSPENDED_MESSAGE + " Reason: Spam postings"));
        mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", studentToken))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/v1/notifications/read-all").header("Authorization", studentToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/logout").header("Authorization", studentToken))
                .andExpect(status().isOk());
    }

    @Test
    void suspendedPostersOpenPostingsLeaveTheFeed() throws Exception {
        // US-46 AC1
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User suspended = saveUser("suspended@dal.ca", Role.STUDENT);
        User active = saveUser("active@dal.ca", Role.STUDENT);
        saveOpenPosting(suspended, "Suspended poster's posting");
        saveOpenPosting(active, "Active poster's posting");
        suspend(admin, suspended.getId(), "Spam postings").andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/postings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title").value("Active poster's posting"));
        mockMvc.perform(get("/api/v1/postings").param("q", "posting"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].title", not(hasItem("Suspended poster's posting"))));
    }

    @Test
    void adminCannotSuspendAnotherAdmin() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User otherAdmin = saveUser("other.admin@dal.ca", Role.ADMIN);

        suspend(admin, otherAdmin.getId(), "Testing")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Administrators cannot be suspended."));
        login("other.admin@dal.ca", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void adminCannotSuspendThemselves() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);

        suspend(admin, admin.getId(), "Testing").andExpect(status().isForbidden());
        login("admin@dal.ca", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void studentCannotSuspendOrReinstate() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);
        User other = saveUser("other@dal.ca", Role.STUDENT);

        suspend(student, other.getId(), "Testing").andExpect(status().isForbidden());
        reinstate(student, other.getId()).andExpect(status().isForbidden());
        login("other@dal.ca", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void anonymousCannotSuspendOrReinstate() throws Exception {
        User student = saveUser("student@dal.ca", Role.STUDENT);

        mockMvc.perform(
                        post("/api/v1/admin/users/" + student.getId() + "/suspend")
                                .contentType(APPLICATION_JSON)
                                .content("{\"reason\":\"Testing\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/admin/users/" + student.getId() + "/reinstate"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void suspendingUnknownUserReturns404() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);

        suspend(admin, 999999L, "Testing").andExpect(status().isNotFound());
        reinstate(admin, 999999L).andExpect(status().isNotFound());
    }

    @Test
    void suspendingAnAlreadySuspendedUserIsAConflict() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        suspend(admin, student.getId(), "Again").andExpect(status().isConflict());
    }

    @Test
    void reinstatedUserCanLogInAgain() throws Exception {
        // US-46 AC3
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());

        reinstate(admin, student.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suspended").value(false))
                .andExpect(jsonPath("$.suspendedAt").doesNotExist())
                .andExpect(jsonPath("$.suspensionReason").doesNotExist());
        login("student@dal.ca", PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());
    }

    @Test
    void reinstatedPostersOpenPostingsReturnToTheFeed() throws Exception {
        // US-46 AC3
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        saveOpenPosting(student, "Comes back");
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());
        reinstate(admin, student.getId()).andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/postings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].title").value("Comes back"));
    }

    @Test
    void reinstatingNotifiesTheUser() throws Exception {
        // US-46 AC3: the suspension notice stays in history, newest first.
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        suspend(admin, student.getId(), "Spam postings").andExpect(status().isOk());
        reinstate(admin, student.getId()).andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].type").value("ACCOUNT_REINSTATED"))
                .andExpect(jsonPath("$.data[0].message", containsString("reinstated")))
                .andExpect(jsonPath("$.data[1].type").value("ACCOUNT_SUSPENDED"));
    }

    @Test
    void reinstatingAUserWhoIsNotSuspendedIsAConflict() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);

        reinstate(admin, student.getId()).andExpect(status().isConflict());
    }
}

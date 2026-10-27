package ca.dal.peerwork.notification;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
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
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;

/** US-24 "View My Notifications": the list, newest first, with read and unread state. */
@SpringBootTest
@AutoConfigureMockMvc
class NotificationListIntegrationTest {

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

    private User john;
    private User priya;

    @BeforeEach
    void setup() {
        clean();
        john = student("John Doe", "john@dal.ca");
        priya = student("Priya Nair", "priya@dal.ca");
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

    // AC1: I see my notifications listed newest first, and only mine.
    @Test
    void myNotifications_areListedNewestFirst() throws Exception {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        notify(john, "Older", now.minus(2, ChronoUnit.HOURS));
        notify(john, "Newer", now.minus(1, ChronoUnit.HOURS));
        notify(priya, "Not mine", now);

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(john)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].message", is("Newer")))
                .andExpect(jsonPath("$.data[1].message", is("Older")));
    }

    // AC1: MySQL keeps whole seconds, so notifications from the same second still list the latest first.
    @Test
    void notificationsFromTheSameSecond_listTheLatestFirst() throws Exception {
        Instant sameSecond = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        notify(john, "First", sameSecond);
        notify(john, "Second", sameSecond);
        notify(john, "Third", sameSecond);

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(john)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].message", is("Third")))
                .andExpect(jsonPath("$.data[1].message", is("Second")))
                .andExpect(jsonPath("$.data[2].message", is("First")));
    }

    // AC2: after I read one notification, I can tell it apart from the unread ones.
    @Test
    void readingOneNotification_leavesTheOthersUnread() throws Exception {
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        Notification read = notify(john, "Read me", now.minus(1, ChronoUnit.HOURS));
        notify(john, "Still new", now);

        mockMvc.perform(put("/api/v1/notifications/" + read.getId() + "/read").header("Authorization", bearer(john)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(john)))
                .andExpect(jsonPath("$.data[0].message", is("Still new")))
                .andExpect(jsonPath("$.data[0].isRead", is(false)))
                .andExpect(jsonPath("$.data[1].message", is("Read me")))
                .andExpect(jsonPath("$.data[1].isRead", is(true)));
        mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", bearer(john)))
                .andExpect(jsonPath("$.data.unreadCount", is(1)));
    }

    // AC2: marking everything as read leaves nothing unread.
    @Test
    void markingAllAsRead_leavesNothingUnread() throws Exception {
        Instant now = Instant.now();
        notify(john, "One", now);
        notify(john, "Two", now);

        mockMvc.perform(put("/api/v1/notifications/read-all").header("Authorization", bearer(john)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", bearer(john)))
                .andExpect(jsonPath("$.data.unreadCount", is(0)));
    }

    // Someone else's notification stays unread when I try to mark it.
    @Test
    void markingSomeoneElsesNotification_leavesItUnread() throws Exception {
        Notification priyas = notify(priya, "Priya's", Instant.now());

        mockMvc.perform(put("/api/v1/notifications/" + priyas.getId() + "/read").header("Authorization", bearer(john)));

        assertFalse(notificationRepository.findById(priyas.getId()).orElseThrow().isRead());
    }

    private Notification notify(User user, String message, Instant createdAt) {
        Notification notification = new Notification(user, "POSTING_MATCH", message, null);
        notification.setCreatedAt(createdAt);
        return notificationRepository.save(notification);
    }

    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user).token();
    }
}

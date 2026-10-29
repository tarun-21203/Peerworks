package ca.dal.peerwork.notification;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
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
import org.springframework.test.web.servlet.ResultActions;

/**
 * US-31 "Notified of New Messages": one test per acceptance criterion, plus who is notified and how
 * often. Written before message notifications exist (TDD), so the tests fail until the feature exists.
 */
@SpringBootTest
@AutoConfigureMockMvc
class NewMessageNotificationIntegrationTest {

    private static final String TITLE = "Tutor for CSCI 2110";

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

    private User sarah;
    private User priya;
    private User john;
    private Application application;

    @BeforeEach
    void setup() {
        clean();
        sarah = student("Sarah Chen", "sarah@dal.ca");
        priya = student("Priya Nair", "priya@dal.ca");
        john = student("John Doe", "john@dal.ca");
        // Priya applied to Sarah's posting; created directly so no new-applicant notification is made.
        application = applicationRepository.save(new Application(posting(sarah, TITLE), priya, "I can help."));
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

    // AC1: someone sends me a message -> I am notified, and it links to the conversation.
    @Test
    void messageFromThePoster_notifiesTheApplicantWithALinkToTheConversation() throws Exception {
        send(sarah, "Are you free on Monday?");

        notifications(priya)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("NEW_MESSAGE")))
                .andExpect(jsonPath("$.data[0].message", is("Sarah Chen sent you a message about \"" + TITLE + "\"")))
                .andExpect(jsonPath("$.data[0].relatedId").value(application.getId()))
                .andExpect(jsonPath("$.data[0].isRead", is(false)));
    }

    // AC1: it works both ways; the applicant's message notifies the poster.
    @Test
    void messageFromTheApplicant_notifiesThePoster() throws Exception {
        send(priya, "Hi Sarah, are evenings okay for you?");

        notifications(sarah)
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].message", is("Priya Nair sent you a message about \"" + TITLE + "\"")));
    }

    // The sender gets nothing for their own message.
    @Test
    void sendingAMessage_doesNotNotifyTheSender() throws Exception {
        send(sarah, "Are you free on Monday?");

        assertEquals(0, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(sarah.getId()).size());
    }

    // Several messages before I read them make one notification, not one each.
    @Test
    void severalUnreadMessages_makeOneNotification() throws Exception {
        send(sarah, "Are you free on Monday?");
        send(sarah, "Or Tuesday?");
        send(sarah, "Let me know either way.");

        notifications(priya).andExpect(jsonPath("$.data", hasSize(1)));
    }

    // Opening the conversation reads its notification too, and the next message notifies me again.
    @Test
    void openingTheConversation_readsItsNotification_andTheNextMessageNotifiesAgain() throws Exception {
        send(sarah, "Are you free on Monday?");

        mockMvc.perform(get("/api/v1/applications/" + application.getId() + "/messages")
                        .header("Authorization", bearer(priya)))
                .andExpect(status().isOk());
        notifications(priya).andExpect(jsonPath("$.data[0].isRead", is(true)));
        unreadCount(priya).andExpect(jsonPath("$.data.unreadCount", is(0)));

        send(sarah, "Let me know either way.");

        notifications(priya)
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].isRead", is(false)));
        unreadCount(priya).andExpect(jsonPath("$.data.unreadCount", is(1)));
    }

    // AC2: message notifications are listed with my other notifications, newest first.
    @Test
    void messageNotifications_areListedWithMyOtherNotifications() throws Exception {
        // John applies to a posting of Priya's, so she also has a new-applicant notification.
        Posting priyasPosting = posting(priya, "Poster design for DalHacks");
        mockMvc.perform(post("/api/v1/postings/" + priyasPosting.getId() + "/applications")
                        .header("Authorization", bearer(john))
                        .contentType(APPLICATION_JSON)
                        .content("{\"shortNote\":\"I design posters.\"}"))
                .andExpect(status().isCreated());
        send(sarah, "Are you free on Monday?");

        notifications(priya)
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].type", is("NEW_MESSAGE")))
                .andExpect(jsonPath("$.data[1].type", is("NEW_APPLICATION")));
        unreadCount(priya).andExpect(jsonPath("$.data.unreadCount", is(2)));
    }

    private void send(User sender, String body) throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/messages")
                        .header("Authorization", bearer(sender))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", body))))
                .andExpect(status().isCreated());
    }

    private ResultActions notifications(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(user)));
    }

    private ResultActions unreadCount(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", bearer(user)));
    }

    private Posting posting(User poster, String title) {
        return postingRepository.save(new Posting(
                poster,
                title,
                "Help wanted for a few weeks.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));
    }

    /** A verified student with a profile. */
    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        profileRepository.save(new Profile(user, "Computer Science", null));
        return user;
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user).token();
    }
}

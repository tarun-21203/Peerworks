package ca.dal.peerwork.message;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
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
 * US-30 "View My Conversations": one test per acceptance criterion, plus who sees what.
 * Written before the conversations list exists (TDD), so every test fails until the feature exists.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ConversationListIntegrationTest {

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
    private User john;
    private User priya;
    private User outsider;
    private Application tutoringApplication;
    private Application designApplication;

    @BeforeEach
    void setup() {
        clean();
        sarah = student("Sarah Chen", "sarah@dal.ca");
        john = student("John Doe", "john@dal.ca");
        priya = student("Priya Nair", "priya@dal.ca");
        outsider = student("Meera Joshi", "meera@dal.ca");

        // Priya applied to one posting by Sarah and one by John.
        tutoringApplication = applicationRepository.save(
                new Application(posting(sarah, "Tutor for CSCI 2110"), priya, "I can help."));
        designApplication = applicationRepository.save(
                new Application(posting(john, "Poster design for DalHacks"), priya, "I design posters."));
    }

    // Other test classes share this H2 database, so leave it empty. Conversations, their messages
    // and who read them go with their application.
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

    // AC1: each conversation shows the posting title, the other person and the latest message,
    // the one with the newest message first.
    @Test
    void myConversations_newestFirst_withPostingOtherPersonAndLatestMessage() throws Exception {
        send(priya, tutoringApplication, "Hi Sarah, are evenings okay for you?");
        send(john, designApplication, "Can you share a portfolio?");

        listConversations(priya)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].applicationId", is(designApplication.getId().intValue())))
                .andExpect(jsonPath("$.data[0].postingTitle", is("Poster design for DalHacks")))
                .andExpect(jsonPath("$.data[0].otherPersonName", is("John Doe")))
                .andExpect(jsonPath("$.data[0].lastMessage", is("Can you share a portfolio?")))
                .andExpect(jsonPath("$.data[1].postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data[1].otherPersonName", is("Sarah Chen")))
                .andExpect(jsonPath("$.data[1].lastMessage", is("Hi Sarah, are evenings okay for you?")));

        // A reply moves that conversation back to the top, with the reply as its latest message.
        send(sarah, tutoringApplication, "Evenings are perfect.");

        listConversations(priya)
                .andExpect(jsonPath("$.data[0].postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data[0].lastMessage", is("Evenings are perfect.")))
                .andExpect(jsonPath("$.data[1].postingTitle", is("Poster design for DalHacks")));
    }

    // AC1: an application nobody has written about yet is not a conversation.
    @Test
    void applicationWithoutMessages_isNotListed() throws Exception {
        listConversations(priya)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    // AC1: the poster sees the same conversation from their side; nobody else sees it.
    @Test
    void onlyThePosterAndTheApplicant_seeTheConversation() throws Exception {
        send(priya, tutoringApplication, "Hi Sarah.");

        listConversations(sarah)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].otherPersonName", is("Priya Nair")));
        listConversations(john).andExpect(jsonPath("$.data", hasSize(0)));
        listConversations(outsider).andExpect(jsonPath("$.data", hasSize(0)));
    }

    // AC2: a message from the other person makes the conversation unread; my own messages do not.
    @Test
    void newMessageFromTheOtherPerson_isUnread_ownMessageIsNot() throws Exception {
        send(sarah, tutoringApplication, "Are you free on Monday?");

        listConversations(priya).andExpect(jsonPath("$.data[0].unread", is(true)));
        listConversations(sarah).andExpect(jsonPath("$.data[0].unread", is(false)));
    }

    // AC3: opening the conversation shows it in full and marks it as read, until the next message.
    @Test
    void openingTheConversation_marksItRead() throws Exception {
        send(sarah, tutoringApplication, "Are you free on Monday?");
        send(sarah, tutoringApplication, "Or Tuesday?");

        readConversation(priya, tutoringApplication)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages", hasSize(2)));
        listConversations(priya).andExpect(jsonPath("$.data[0].unread", is(false)));

        send(sarah, tutoringApplication, "Let me know either way.");
        listConversations(priya).andExpect(jsonPath("$.data[0].unread", is(true)));
    }

    // AC3: reading is per person, so Priya opening it leaves Sarah's unread reply unread.
    @Test
    void readingIsPerPerson() throws Exception {
        send(sarah, tutoringApplication, "Are you free on Monday?");
        send(priya, tutoringApplication, "Monday works.");

        readConversation(priya, tutoringApplication).andExpect(status().isOk());

        listConversations(sarah).andExpect(jsonPath("$.data[0].unread", is(true)));
    }

    @Test
    void withoutLogin_isUnauthorized() throws Exception {
        mockMvc.perform(get("/api/v1/conversations")).andExpect(status().isUnauthorized());
    }

    private ResultActions listConversations(User reader) throws Exception {
        return mockMvc.perform(get("/api/v1/conversations").header("Authorization", "Bearer " + tokenFor(reader)));
    }

    private ResultActions readConversation(User reader, Application target) throws Exception {
        return mockMvc.perform(get(messagesUrl(target)).header("Authorization", "Bearer " + tokenFor(reader)));
    }

    private void send(User sender, Application target, String body) throws Exception {
        mockMvc.perform(post(messagesUrl(target))
                        .header("Authorization", "Bearer " + tokenFor(sender))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("body", body))))
                .andExpect(status().isCreated());
    }

    private String messagesUrl(Application target) {
        return "/api/v1/applications/" + target.getId() + "/messages";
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

    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }
}

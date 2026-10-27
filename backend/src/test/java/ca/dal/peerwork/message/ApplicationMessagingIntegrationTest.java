package ca.dal.peerwork.message;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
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
 * US-29 "Message About an Application": one test per acceptance criterion, plus the message rules.
 * Written before the messaging code (TDD), so every test fails until the feature exists.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ApplicationMessagingIntegrationTest {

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

    private User poster;
    private User applicant;
    private User otherApplicant;
    private User outsider;
    private Application application;
    private Application otherApplication;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca");
        applicant = student("Priya Nair", "priya@dal.ca");
        otherApplicant = student("John Doe", "john@dal.ca");
        outsider = student("Meera Joshi", "meera@dal.ca");

        Posting posting = postingRepository.save(new Posting(
                poster,
                "Tutor for CSCI 2110",
                "Weekly help with data structures assignments.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));
        application = applicationRepository.save(new Application(posting, applicant, "I can help."));
        otherApplication = applicationRepository.save(new Application(posting, otherApplicant, "Me too."));
    }

    // Other test classes share this H2 database, so leave it empty. Conversations and their
    // messages go with their application.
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

    // AC1: before anyone writes, the conversation is empty and open to both people.
    @Test
    void conversationBeforeAnyMessage_isEmptyAndOpen() throws Exception {
        readConversation(applicant, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data.otherPersonName", is("Sarah Chen")))
                .andExpect(jsonPath("$.data.canSend", is(true)))
                .andExpect(jsonPath("$.data.messages", hasSize(0)));
    }

    // AC1: the applicant writes first on a pending application -> the poster can read it.
    @Test
    void applicantSendsFirstMessage_onPendingApplication_posterCanReadIt() throws Exception {
        send(applicant, application, "Hi Sarah, are evenings okay for you?")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.body", is("Hi Sarah, are evenings okay for you?")))
                .andExpect(jsonPath("$.data.senderName", is("Priya Nair")));

        readConversation(poster, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.otherPersonName", is("Priya Nair")))
                .andExpect(jsonPath("$.data.messages", hasSize(1)))
                .andExpect(jsonPath("$.data.messages[0].body", is("Hi Sarah, are evenings okay for you?")))
                .andExpect(jsonPath("$.data.messages[0].senderName", is("Priya Nair")))
                .andExpect(jsonPath("$.data.messages[0].mine", is(false)));
    }

    // AC1: on an accepted application both people keep talking, oldest message first.
    @Test
    void posterAndApplicantReply_onAcceptedApplication_messagesInOrder() throws Exception {
        accept(application);

        send(poster, application, "Welcome aboard! Does Monday work?").andExpect(status().isCreated());
        send(applicant, application, "Monday works, see you then.").andExpect(status().isCreated());

        readConversation(applicant, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canSend", is(true)))
                .andExpect(jsonPath("$.data.messages", hasSize(2)))
                .andExpect(jsonPath("$.data.messages[0].body", is("Welcome aboard! Does Monday work?")))
                .andExpect(jsonPath("$.data.messages[0].mine", is(false)))
                .andExpect(jsonPath("$.data.messages[1].body", is("Monday works, see you then.")))
                .andExpect(jsonPath("$.data.messages[1].mine", is(true)));
    }

    // AC2: anyone other than the poster and the applicant is refused, and nothing is saved.
    @Test
    void anotherStudent_cannotReadOrSend() throws Exception {
        send(applicant, application, "Hi Sarah.").andExpect(status().isCreated());

        readConversation(outsider, application).andExpect(status().isForbidden());
        send(outsider, application, "Let me in.").andExpect(status().isForbidden());
        // Another applicant on the same posting is still an outsider to this conversation.
        readConversation(otherApplicant, application).andExpect(status().isForbidden());

        readConversation(poster, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.messages", hasSize(1)));
    }

    // AC2: without a login there is no access at all.
    @Test
    void withoutLogin_isUnauthorized() throws Exception {
        mockMvc.perform(get(messagesUrl(application))).andExpect(status().isUnauthorized());
        mockMvc.perform(post(messagesUrl(application))
                        .contentType(APPLICATION_JSON)
                        .content(json("Hello?")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unknownApplication_isNotFound() throws Exception {
        mockMvc.perform(get("/api/v1/applications/999999/messages")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isNotFound());
    }

    // AC3: after a decline the earlier messages stay readable, but no new ones can be sent.
    @Test
    void declinedApplication_isReadOnly() throws Exception {
        send(applicant, application, "Hi Sarah, are evenings okay for you?").andExpect(status().isCreated());
        decline(application);

        readConversation(applicant, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canSend", is(false)))
                .andExpect(jsonPath("$.data.readOnlyReason", is("This application was declined.")))
                .andExpect(jsonPath("$.data.messages", hasSize(1)));

        send(applicant, application, "Any chance you'd reconsider?")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", is("This conversation is read-only.")));
        send(poster, application, "Sorry, it's filled.").andExpect(status().isBadRequest());
    }

    // AC3: once someone else is accepted, this applicant's conversation becomes read-only,
    // while the accepted pair can still message each other.
    @Test
    void postingFilledBySomeoneElse_isReadOnly() throws Exception {
        send(applicant, application, "Hi Sarah.").andExpect(status().isCreated());
        accept(otherApplication);

        readConversation(applicant, application)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canSend", is(false)))
                .andExpect(jsonPath("$.data.readOnlyReason", is("This posting was filled by someone else.")))
                .andExpect(jsonPath("$.data.messages", hasSize(1)));
        send(applicant, application, "Still interested!").andExpect(status().isBadRequest());

        send(otherApplicant, otherApplication, "Thanks for picking me!").andExpect(status().isCreated());
    }

    // AC1: the applicant reaches the conversation from the posting, so its details carry their application.
    @Test
    void postingDetails_giveTheApplicantTheirApplicationOnly() throws Exception {
        Long postingId = application.getPosting().getId();
        mockMvc.perform(get("/api/v1/postings/" + postingId).header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.myApplicationId", is(application.getId().intValue())));

        mockMvc.perform(get("/api/v1/postings/" + postingId).header("Authorization", "Bearer " + tokenFor(outsider)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.myApplicationId").value(nullValue()));
    }

    @Test
    void emptyMessage_isRejectedWithFieldError() throws Exception {
        send(applicant, application, "   ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.body", is("Message is required")));
    }

    @Test
    void tooLongMessage_isRejectedWithFieldError() throws Exception {
        send(applicant, application, "a".repeat(2001))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.body", is("Message must be 2000 characters or fewer")));
    }

    private ResultActions send(User sender, Application target, String body) throws Exception {
        return mockMvc.perform(post(messagesUrl(target))
                .header("Authorization", "Bearer " + tokenFor(sender))
                .contentType(APPLICATION_JSON)
                .content(json(body)));
    }

    private ResultActions readConversation(User reader, Application target) throws Exception {
        return mockMvc.perform(get(messagesUrl(target)).header("Authorization", "Bearer " + tokenFor(reader)));
    }

    private void accept(Application target) throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + target.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());
    }

    private void decline(Application target) throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + target.getId() + "/decline")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());
    }

    private String messagesUrl(Application target) {
        return "/api/v1/applications/" + target.getId() + "/messages";
    }

    private String json(String body) throws Exception {
        return objectMapper.writeValueAsString(Map.of("body", body));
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

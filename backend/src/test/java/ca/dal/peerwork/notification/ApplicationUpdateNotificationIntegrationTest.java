package ca.dal.peerwork.notification;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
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

/** US-22 "Notified of Application Updates": one test per acceptance criterion, plus edge cases. */
@SpringBootTest
@AutoConfigureMockMvc
class ApplicationUpdateNotificationIntegrationTest {

    private static final String TITLE = "Tutor for CSCI 2110";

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
    private User john;
    private User priya;
    private Posting posting;
    private Application johnsApplication;
    private Application priyasApplication;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca");
        john = student("John Doe", "john@dal.ca");
        priya = student("Priya Nair", "priya@dal.ca");

        posting = postingRepository.save(new Posting(
                poster,
                TITLE,
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));
        johnsApplication = applicationRepository.save(new Application(posting, john, "I can help."));
        priyasApplication = applicationRepository.save(new Application(posting, priya, "I am interested."));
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

    // AC1: the poster accepts my application -> I am notified that I was accepted.
    @Test
    void acceptingMyApplication_notifiesMeThatIWasAccepted() throws Exception {
        decide(johnsApplication, "accept");

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(john)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("APPLICATION_ACCEPTED")))
                .andExpect(jsonPath("$.data[0].message", is("You were accepted for \"" + TITLE + "\"")))
                .andExpect(jsonPath("$.data[0].relatedId").value(posting.getId()))
                .andExpect(jsonPath("$.data[0].isRead", is(false)));
    }

    // AC2: the poster declines my application -> I am notified that I was not selected.
    @Test
    void decliningMyApplication_notifiesMeThatIWasNotSelected() throws Exception {
        decide(johnsApplication, "decline");

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(john)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("APPLICATION_NOT_SELECTED")))
                .andExpect(jsonPath("$.data[0].message", is("You were not selected for \"" + TITLE + "\"")))
                .andExpect(jsonPath("$.data[0].relatedId").value(posting.getId()));
    }

    // AC2: the posting goes to someone else -> every other pending applicant hears they were not selected.
    @Test
    void acceptingSomeoneElse_notifiesMeThatIWasNotSelected() throws Exception {
        decide(johnsApplication, "accept");

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(priya)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("APPLICATION_NOT_SELECTED")));
        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(john.getId()).size());
        assertEquals(0, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(poster.getId()).size());
    }

    // A student who was already declined is not told a second time when someone else is accepted.
    @Test
    void acceptingSomeoneElse_doesNotNotifyAnApplicantWhoWasAlreadyDeclined() throws Exception {
        decide(priyasApplication, "decline");
        decide(johnsApplication, "accept");

        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(priya.getId()).size());
    }

    // No status change, no notification: only the posting owner can accept.
    @Test
    void rejectedAcceptAttempt_notifiesNobody() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + johnsApplication.getId() + "/accept")
                        .header("Authorization", bearer(priya)))
                .andExpect(status().isForbidden());

        assertEquals(0, notificationRepository.count());
    }

    /** The poster accepts or declines this application. */
    private void decide(Application application, String decision) throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/" + decision)
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk());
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

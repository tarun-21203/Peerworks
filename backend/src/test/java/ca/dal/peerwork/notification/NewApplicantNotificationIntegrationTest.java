package ca.dal.peerwork.notification;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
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
import org.springframework.test.web.servlet.ResultActions;

/** US-23 "Notified of New Applicants": the acceptance criterion, plus who is and is not notified. */
@SpringBootTest
@AutoConfigureMockMvc
class NewApplicantNotificationIntegrationTest {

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
    private Posting posting;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca");
        john = student("John Doe", "john@dal.ca");
        posting = postingRepository.save(new Posting(
                poster,
                TITLE,
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));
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

    // AC1: a student applies to my open posting -> I am notified, and it points at that posting's applicants.
    @Test
    void studentAppliesToMyOpenPosting_notifiesMeWithALinkToItsApplicants() throws Exception {
        apply(john).andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("NEW_APPLICATION")))
                .andExpect(jsonPath("$.data[0].message", is("John Doe applied to your posting: \"" + TITLE + "\"")))
                .andExpect(jsonPath("$.data[0].relatedId").value(posting.getId()))
                .andExpect(jsonPath("$.data[0].isRead", is(false)));
    }

    // Only the poster hears about it; the applicant gets nothing for their own application.
    @Test
    void applying_doesNotNotifyTheApplicant() throws Exception {
        apply(john).andExpect(status().isCreated());

        assertEquals(0, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(john.getId()).size());
    }

    // A closed posting takes no applications, so there is nothing to notify.
    @Test
    void applyingToAClosedPosting_notifiesNobody() throws Exception {
        posting.setStatus(PostingStatus.CLOSED);
        postingRepository.save(posting);

        apply(john).andExpect(status().isBadRequest());

        assertEquals(0, notificationRepository.count());
    }

    // Applying twice is refused, and the poster is notified once.
    @Test
    void duplicateApplication_notifiesThePosterOnce() throws Exception {
        apply(john).andExpect(status().isCreated());
        apply(john).andExpect(status().isConflict());

        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(poster.getId()).size());
    }

    private ResultActions apply(User applicant) throws Exception {
        return mockMvc.perform(post("/api/v1/postings/" + posting.getId() + "/applications")
                .header("Authorization", bearer(applicant))
                .contentType(APPLICATION_JSON)
                .content("{\"shortNote\":\"I can help with Java.\"}"));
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

package ca.dal.peerwork.application;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;

import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;

@SpringBootTest
@AutoConfigureMockMvc
class ApplicationAcceptanceIntegrationTest {

    @Autowired
    MockMvc mockMvc;
    @Autowired
    UserRepository userRepository;
    @Autowired
    ProfileRepository profileRepository;
    @Autowired
    InterestRepository interestRepository;
    @Autowired
    UserInterestRepository userInterestRepository;
    @Autowired
    PostingRepository postingRepository;
    @Autowired
    ApplicationRepository applicationRepository;
    @Autowired
    NotificationRepository notificationRepository;
    @Autowired
    VerificationTokenRepository verificationTokenRepository;
    @Autowired
    PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired
    JwtService jwtService;

    private User poster;
    private User applicantOne;
    private User applicantTwo;
    private Application applicationOne;
    private Application applicationTwo;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca");
        applicantOne = student("John Doe", "john@dal.ca");
        applicantTwo = student("Priya Nair", "priya@dal.ca");

        Posting posting = new Posting(
                poster,
                "Tutor for CSCI 2110",
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        posting = postingRepository.save(posting);
        applicationOne = applicationRepository.save(new Application(posting, applicantOne, "I can help."));
        applicationTwo = applicationRepository.save(new Application(posting, applicantTwo, "I am interested."));
    }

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

    @Test
    void acceptApplication_ownerGetsUpdatedApplicationAndApplicantSeesAcceptedStatus() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.id", is(applicationOne.getId().intValue())))
                .andExpect(jsonPath("$.data.status", is("ACCEPTED")));

        mockMvc.perform(get("/api/v1/applications/my")
                .header("Authorization", "Bearer " + tokenFor(applicantOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status", is("ACCEPTED")));

        mockMvc.perform(get("/api/v1/postings/" + applicationOne.getPosting().getId())
                .header("Authorization", "Bearer " + tokenFor(applicantOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.posterEmail", is("sarah@dal.ca")));
    }

    @Test
    void acceptApplication_fillsPostingAndDeclinesOtherPendingApplications() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("ACCEPTED")));

        assertEquals(
                PostingStatus.FILLED,
                postingRepository.findById(applicationOne.getPosting().getId()).orElseThrow().getStatus());
        assertEquals(
                ApplicationStatus.ACCEPTED,
                applicationRepository.findById(applicationOne.getId()).orElseThrow().getStatus());
        assertEquals(
                ApplicationStatus.DECLINED,
                applicationRepository.findById(applicationTwo.getId()).orElseThrow().getStatus());

        mockMvc.perform(get("/api/v1/applications/my")
                        .header("Authorization", "Bearer " + tokenFor(applicantTwo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status", is("DECLINED")));
    }

    @Test
    void acceptingApplicationRemovesPostingFromFeedAndPreventsNewApplications() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/postings")
                        .header("Authorization", "Bearer " + tokenFor(applicantTwo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));

        User newApplicant = student("New Student", "new-student@dal.ca");
        mockMvc.perform(post("/api/v1/postings/" + applicationOne.getPosting().getId() + "/applications")
                        .header("Authorization", "Bearer " + tokenFor(newApplicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"shortNote\":\"I would still like to apply.\"}"))
                .andExpect(status().isBadRequest());

        assertEquals(2, applicationRepository.count());
        assertEquals(
                PostingStatus.FILLED,
                postingRepository.findById(applicationOne.getPosting().getId()).orElseThrow().getStatus());
    }

    @Test
    void declineApplication_ownerDeclinesAndApplicantSeesNotSelectedWithoutPosterContact() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.id", is(applicationOne.getId().intValue())))
                .andExpect(jsonPath("$.data.status", is("DECLINED")));

        assertEquals(
                ApplicationStatus.DECLINED,
                applicationRepository.findById(applicationOne.getId()).orElseThrow().getStatus());

        mockMvc.perform(get("/api/v1/applications/my")
                .header("Authorization", "Bearer " + tokenFor(applicantOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].status", is("DECLINED")))
                .andExpect(jsonPath("$.data[0].posterEmail", nullValue()));

        mockMvc.perform(get("/api/v1/postings/" + applicationOne.getPosting().getId())
                .header("Authorization", "Bearer " + tokenFor(applicantOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasApplied", is(true)))
                .andExpect(jsonPath("$.data.posterEmail", nullValue()));
    }

    @Test
    void declineApplication_nonOwnerIsForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(applicantTwo)))
                .andExpect(status().isForbidden());

        assertEquals(
                ApplicationStatus.PENDING,
                applicationRepository.findById(applicationOne.getId()).orElseThrow().getStatus());
    }

    @Test
    void declineApplication_withoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void declineApplication_notFound() throws Exception {
        mockMvc.perform(post("/api/v1/applications/999999/decline")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isNotFound());
    }

    @Test
    void declineApplication_rejectsAnApplicationThatIsNoLongerPending() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        assertEquals(
                ApplicationStatus.ACCEPTED,
                applicationRepository.findById(applicationOne.getId()).orElseThrow().getStatus());
    }

    @Test
    void declineApplication_cannotBeDeclinedTwice() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        assertEquals(
                ApplicationStatus.DECLINED,
                applicationRepository.findById(applicationOne.getId()).orElseThrow().getStatus());
    }

    @Test
    void acceptApplication_nonOwnerIsForbidden() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                .header("Authorization", "Bearer " + tokenFor(applicantTwo)))
                .andExpect(status().isForbidden());
    }

    @Test
    void acceptApplication_rejectsSecondAcceptedApplicant() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/applications/" + applicationTwo.getId() + "/accept")
                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertEquals(
                ApplicationStatus.DECLINED,
                applicationRepository.findById(applicationTwo.getId()).orElseThrow().getStatus());
    }

    @Test
    void acceptApplication_withoutLoginIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + applicationOne.getId() + "/accept"))
                .andExpect(status().isUnauthorized());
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

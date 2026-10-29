package ca.dal.peerwork.application;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import java.math.BigDecimal;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ApplicationContactIntegrationTest {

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

    private User poster;
    private User acceptedApplicant;
    private User pendingApplicant;
    private User declinedApplicant;
    private User otherStudent;
    private Posting posting;
    private Application acceptedCandidate;
    private Application pendingCandidate;
    private Application declinedCandidate;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah-contact@dal.ca");
        acceptedApplicant = student("John Doe", "john-contact@dal.ca");
        pendingApplicant = student("Priya Nair", "priya-contact@dal.ca");
        declinedApplicant = student("Alex Smith", "alex-contact@dal.ca");
        otherStudent = student("Taylor Brown", "taylor-contact@dal.ca");

        posting = postingRepository.save(new Posting(
                poster,
                "Tutor for CSCI 2110",
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00")));

        acceptedCandidate = applicationRepository.save(
                new Application(posting, acceptedApplicant, "I can help."));
        pendingCandidate = applicationRepository.save(
                new Application(posting, pendingApplicant, "I am interested."));
        declinedCandidate = new Application(posting, declinedApplicant, "Please consider me.");
        declinedCandidate.setStatus(ApplicationStatus.DECLINED);
        declinedCandidate = applicationRepository.save(declinedCandidate);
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
    void acceptedPairCanSeeEachOthersContactInformation() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + acceptedCandidate.getId() + "/accept")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("ACCEPTED")));

        assertEquals(
                ApplicationStatus.ACCEPTED,
                applicationRepository.findById(acceptedCandidate.getId()).orElseThrow().getStatus());

        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(acceptedApplicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.posterEmail", is(poster.getEmail())));

        mockMvc.perform(get("/api/v1/applications/my")
                        .header("Authorization", bearer(acceptedApplicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].posterEmail", is(poster.getEmail())));

        mockMvc.perform(get("/api/v1/postings/" + posting.getId() + "/applications")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(acceptedApplicant.getEmail())));
    }

    @Test
    void pendingApplicantCannotSeePostersContactInformation() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(pendingApplicant)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(poster.getEmail()))));

        mockMvc.perform(get("/api/v1/applications/my")
                        .header("Authorization", bearer(pendingApplicant)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(poster.getEmail()))))
                .andExpect(content().string(not(containsString(pendingApplicant.getEmail()))));
    }

    @Test
    void declinedApplicantCannotSeePostersContactInformation() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(declinedApplicant)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(poster.getEmail()))));

        mockMvc.perform(get("/api/v1/applications/my")
                        .header("Authorization", bearer(declinedApplicant)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(poster.getEmail()))))
                .andExpect(content().string(not(containsString(declinedApplicant.getEmail()))));
    }

    @Test
    void posterCannotSeePendingApplicantContactInformation() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + posting.getId() + "/applications")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(pendingApplicant.getEmail()))));
    }

    @Test
    void posterCannotSeeDeclinedApplicantContactInformation() throws Exception {
        mockMvc.perform(get("/api/v1/postings/" + posting.getId() + "/applications")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(declinedApplicant.getEmail()))));
    }

    @Test
    void anotherStudentCannotSeeContactInformationOnFilledPosting() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + acceptedCandidate.getId() + "/accept")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk());

        posting.setStatus(PostingStatus.FILLED);
        postingRepository.save(posting);

        mockMvc.perform(get("/api/v1/postings/" + posting.getId() + "/applications")
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(otherStudent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("FILLED")))
                .andExpect(content().string(not(containsString(poster.getEmail()))))
                .andExpect(content().string(not(containsString(acceptedApplicant.getEmail()))));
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

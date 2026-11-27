package ca.dal.peerwork.review;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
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
import java.time.LocalDate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ReviewIntegrationTest {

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
    @Autowired PaymentRepository paymentRepository;
    @Autowired PayoutRepository payoutRepository;
    @Autowired ReviewRepository reviewRepository;
    @Autowired BookingRepository bookingRepository;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    // Cleaned after each test too, so the rows left here do not reach the next test class.
    @BeforeEach
    @AfterEach
    void clean() {
        reviewRepository.deleteAll();
        payoutRepository.deleteAll();
        paymentRepository.deleteAll();
        notificationRepository.deleteAll();
        bookingRepository.deleteAll();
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

    private User saveUser(String email) {
        User user = new User("Test " + email, email, passwordEncoder.encode("Str0ng!Pass1"), Role.STUDENT);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    private Application saveApplication(User poster, User applicant, ApplicationStatus status) {
        Posting posting = new Posting(
                poster,
                "Tutoring help",
                "Description for tutoring help",
                "Tutoring",
                "Computer Science",
                "5 hrs/week",
                CommitmentType.PART_TIME,
                BigDecimal.ZERO);
        postingRepository.save(posting);
        Application application = new Application(posting, applicant, "I would like to apply.");
        application.setStatus(status);
        return applicationRepository.save(application);
    }

    /** US-36: a project is completed through its confirmed booking; this one has no milestones or amount. */
    private void confirmBooking(Application application) {
        Booking booking = new Booking(application, "Weekly tutoring", LocalDate.now().plusDays(30), null);
        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);
    }

    private void completeAs(User poster, Application application) throws Exception {
        confirmBooking(application);
        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));
    }

    @Test
    void onlyThePosterCompletesTheProjectOnceAndAProjectWithNoAmountNeedsNoPayment() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.ACCEPTED);
        confirmBooking(application);

        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        // A pending application has no project yet, as on every project endpoint.
        Application pending = saveApplication(poster, saveUser("pending@dal.ca"), ApplicationStatus.PENDING);
        mockMvc.perform(post("/api/v1/applications/" + pending.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isForbidden());

        var completedAt = applicationRepository.findById(application.getId())
                .orElseThrow()
                .getCompletedAt();
        assertNotNull(completedAt);
        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());
        assertEquals(completedAt, applicationRepository.findById(application.getId())
                .orElseThrow()
                .getCompletedAt());

        assertEquals(0, paymentRepository.count(), "A project with no agreed amount completes with no payment");
    }

    private void submitReview(User reviewer, Long applicationId, int rating, String comment)
            throws Exception {
        String commentJson = comment == null ? "null" : "\"" + comment + "\"";
        mockMvc.perform(post("/api/v1/reviews/applications/" + applicationId)
                        .header("Authorization", "Bearer " + tokenFor(reviewer))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":" + rating + ",\"comment\":" + commentJson + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rating").value(rating));
    }

    @Test
    void reviewIsUnavailableUntilAcceptedProjectIsCompleted() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(get("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canReview").value(false))
                .andExpect(jsonPath("$.data.completedAt").doesNotExist());

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5}"))
                .andExpect(status().isConflict());
        assertEquals(0, reviewRepository.count());

        completeAs(poster, application);
        Application completed = applicationRepository.findById(application.getId()).orElseThrow();
        assertNotNull(completed.getCompletedAt());

        mockMvc.perform(get("/api/v1/applications/my")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].completedAt").isNotEmpty());

        mockMvc.perform(get("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canReview").value(true))
                .andExpect(jsonPath("$.data.completedAt").isNotEmpty());
    }

    @Test
    void bothParticipantsCanReviewAndEachReviewContributesToRatingSummary() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        User observer = saveUser("observer@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.ACCEPTED);
        completeAs(poster, application);

        submitReview(poster, application.getId(), 5, "Excellent work");
        submitReview(applicant, application.getId(), 3, null);

        mockMvc.perform(get("/api/v1/reviews/users/" + applicant.getId())
                        .header("Authorization", "Bearer " + tokenFor(observer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(5.0))
                .andExpect(jsonPath("$.data.reviewCount").value(1))
                .andExpect(jsonPath("$.data.reviews[0].comment").value("Excellent work"));

        mockMvc.perform(get("/api/v1/reviews/users/" + poster.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(3.0))
                .andExpect(jsonPath("$.data.reviewCount").value(1))
                .andExpect(jsonPath("$.data.reviews[0].comment").doesNotExist());
    }

    @Test
    void ratingSummaryAveragesReviewsAcrossProjectsForTheSameUser() throws Exception {
        User firstPoster = saveUser("first-poster@dal.ca");
        User secondPoster = saveUser("second-poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        User observer = saveUser("observer@dal.ca");
        Application firstApplication =
                saveApplication(firstPoster, applicant, ApplicationStatus.ACCEPTED);
        Application secondApplication =
                saveApplication(secondPoster, applicant, ApplicationStatus.ACCEPTED);
        completeAs(firstPoster, firstApplication);
        completeAs(secondPoster, secondApplication);

        submitReview(firstPoster, firstApplication.getId(), 5, "Excellent work");
        submitReview(secondPoster, secondApplication.getId(), 3, "Good work");

        mockMvc.perform(get("/api/v1/reviews/users/" + applicant.getId())
                        .header("Authorization", "Bearer " + tokenFor(observer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(4.0))
                .andExpect(jsonPath("$.data.reviewCount").value(2))
                .andExpect(jsonPath("$.data.reviews.length()").value(2));
    }

    @Test
    void userWithoutReviewsHasZeroAverageAndAnEmptyReviewList() throws Exception {
        User userWithoutReviews = saveUser("unreviewed@dal.ca");
        User observer = saveUser("observer@dal.ca");

        mockMvc.perform(get("/api/v1/reviews/users/" + userWithoutReviews.getId())
                        .header("Authorization", "Bearer " + tokenFor(observer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(0.0))
                .andExpect(jsonPath("$.data.reviewCount").value(0))
                .andExpect(jsonPath("$.data.reviews.length()").value(0));
    }

    @Test
    void aParticipantCannotReviewTwiceForOneProject() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.ACCEPTED);
        completeAs(poster, application);
        submitReview(poster, application.getId(), 4, "Good");

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":2}"))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.canReview").value(false))
                .andExpect(jsonPath("$.data.hasReviewed").value(true));
        assertEquals(1, reviewRepository.count());
    }

    @Test
    void invalidRatingAndNonParticipantsAreRejected() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        User other = saveUser("other@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.ACCEPTED);
        completeAs(poster, application);

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":0}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":6}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(other))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(other)))
                .andExpect(status().isForbidden());
        assertEquals(0, reviewRepository.count());
    }

    @Test
    void pendingApplicationsCannotBeReviewed() throws Exception {
        User poster = saveUser("poster@dal.ca");
        User applicant = saveUser("applicant@dal.ca");
        Application application = saveApplication(poster, applicant, ApplicationStatus.PENDING);

        mockMvc.perform(post("/api/v1/reviews/applications/" + application.getId())
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5}"))
                .andExpect(status().isForbidden());
        assertEquals(0, reviewRepository.count());
    }
}

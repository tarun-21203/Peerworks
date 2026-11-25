package ca.dal.peerwork.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.Notification;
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
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/**
 * US-41 (TDD, test-first): when the poster marks the project complete, the
 * held escrow payment is released to the accepted applicant. Both parties see
 * 'released' and both are notified. Payments are simulated: no real money moves.
 * US-36: completing the project is the one action, POST
 * /api/v1/applications/{id}/complete; it sets the booking COMPLETED and calls
 * this release, so these tests now go through it.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PaymentReleaseIntegrationTest {

    private static final String SUCCESS_CARD = "4242424242424242";
    private static final String PAYMENT_RELEASED = "PAYMENT_RELEASED";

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
    @Autowired BookingRepository bookingRepository;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    @AfterEach
    void clean() {
        // Payout details reference users, so they go first; then the same
        // FK-order cleanup as PaymentIntegrationTest: the shared test
        // database holds rows from every test class.
        payoutRepository.deleteAll();
        bookingRepository.deleteAll();
        paymentRepository.deleteAll();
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
        User user = new User("Test " + role, email, passwordEncoder.encode("Str0ng!Pass1"), role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    private Posting savePosting(User poster, BigDecimal compensation) {
        Posting posting =
                new Posting(
                        poster,
                        "Tutoring help",
                        "Description for tutoring help",
                        "Tutoring",
                        "Computer Science",
                        "5 hrs/week",
                        CommitmentType.PART_TIME,
                        compensation);
        return postingRepository.save(posting);
    }

    private Application saveApplication(Posting posting, User applicant, ApplicationStatus status) {
        Application application = new Application(posting, applicant, "I would like to apply.");
        application.setStatus(status);
        Application saved = applicationRepository.save(application);
        // US-36: a project is completed on its confirmed booking; the amount is what was agreed.
        BigDecimal compensation = posting.getCompensation();
        BigDecimal amount = compensation != null && compensation.signum() > 0 ? compensation : null;
        Booking booking = new Booking(saved, "Tutoring sessions", LocalDate.now().plusDays(14), amount);
        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);
        return saved;
    }

    private String completeUrl(Long applicationId) {
        return "/api/v1/applications/" + applicationId + "/complete";
    }

    private String payBody(Long applicationId, String cardNumber) {
        return "{\"applicationId\":"
                + applicationId
                + ",\"cardNumber\":\""
                + cardNumber
                + "\",\"expiry\":\"12/29\",\"cvc\":\"123\"}";
    }

    /** Pays the agreed amount so the application has a HELD payment. */
    private void payHeld(User poster, Application application) throws Exception {
        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
    }

    /** Gives the applicant payout details so a held payment can be released to them. */
    private void savePayoutDetails(User applicant) {
        payoutRepository.save(
                new PayoutDetails(applicant, "Tarun Chauhan", "Scotiabank", "7890"));
    }

    private List<Notification> releaseNotificationsFor(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId()).stream()
                .filter(n -> PAYMENT_RELEASED.equals(n.getType()))
                .toList();
    }

    @Test
    void posterReleasesHeldPaymentAndBothSeeReleased() throws Exception {
        // US-41 AC1: marking the project complete releases the held payment.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);
        savePayoutDetails(applicant);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"))
                .andExpect(jsonPath("$.data.amount").value(20.00));

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RELEASED"));
    }

    @Test
    void bothPartiesAreNotifiedOnRelease() throws Exception {
        // US-41 AC3: both the poster and the applicant are told the payment was released.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);
        savePayoutDetails(applicant);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        List<Notification> posterNotes = releaseNotificationsFor(poster);
        assertEquals(1, posterNotes.size(), "The poster must get one release notification");
        assertEquals(
                application.getId(),
                posterNotes.get(0).getRelatedId(),
                "The poster notification must link to the application");
        assertTrue(
                posterNotes.get(0).getMessage().contains("Tutoring help"),
                "The poster notification must name the posting");
        assertTrue(
                posterNotes.get(0).getMessage().contains("20.00"),
                "The poster notification must name the amount");

        List<Notification> applicantNotes = releaseNotificationsFor(applicant);
        assertEquals(1, applicantNotes.size(), "The applicant must get one release notification");
        assertEquals(
                application.getId(),
                applicantNotes.get(0).getRelatedId(),
                "The applicant notification must link to the application");
        assertTrue(
                applicantNotes.get(0).getMessage().contains("Tutoring help"),
                "The applicant notification must name the posting");
        assertTrue(
                applicantNotes.get(0).getMessage().contains("20.00"),
                "The applicant notification must name the amount");
    }

    @Test
    void onlyThePosterCanMarkComplete() throws Exception {
        // US-41 AC2: before completion there is no way for anyone else to release the payment.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        User other = saveUser("other@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);
        savePayoutDetails(applicant);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isForbidden());

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(other)))
                .andExpect(status().isForbidden());

        // Nothing was released by the refused attempts.
        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
        assertEquals(0, releaseNotificationsFor(poster).size(), "A refused attempt must not notify the poster");
        assertEquals(0, releaseNotificationsFor(applicant).size(), "A refused attempt must not notify the applicant");
    }

    @Test
    void pendingApplicationCannotBeMarkedComplete() throws Exception {
        // Only an accepted application has a project to complete.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.PENDING);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isForbidden());
    }

    @Test
    void acceptedApplicationWithNoHeldPaymentCannotBeMarkedComplete() throws Exception {
        // An agreed amount exists but nothing was ever held: nothing to release.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        savePayoutDetails(applicant);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        assertEquals(0, paymentRepository.count(), "Nothing is held when there was no held payment");
        assertEquals(0, releaseNotificationsFor(poster).size(), "No release notification for the poster");
        assertEquals(0, releaseNotificationsFor(applicant).size(), "No release notification for the applicant");
    }

    @Test
    void bookingWithNoAgreedAmountNeedsNoRelease() throws Exception {
        // US-41, like US-39 AC3: no agreed amount means no payment to release.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, BigDecimal.ZERO);
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        assertEquals(0, paymentRepository.count(), "No payment is held when no amount was agreed");
        assertEquals(0, releaseNotificationsFor(poster).size(), "No release notification for the poster");
        assertEquals(0, releaseNotificationsFor(applicant).size(), "No release notification for the applicant");
    }

    @Test
    void missingPayoutDetailsBlocksReleaseAndNothingChanges() throws Exception {
        // The applicant has no payout details, so the held payment stays held.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
        assertEquals(1, paymentRepository.count(), "The held payment stays held");
        assertEquals(0, releaseNotificationsFor(poster).size(), "No release notification for the poster");
        assertEquals(0, releaseNotificationsFor(applicant).size(), "No release notification for the applicant");
    }

    @Test
    void markingCompleteTwiceReleasesOnlyOnce() throws Exception {
        // The second attempt is refused (the project is already complete): one release, one notification each.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);
        savePayoutDetails(applicant);

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("COMPLETED"));

        mockMvc.perform(
                        post(completeUrl(application.getId()))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        assertEquals(1, paymentRepository.count(), "One payment row is held and released");
        assertEquals(1, releaseNotificationsFor(poster).size(), "The poster is notified once");
        assertEquals(1, releaseNotificationsFor(applicant).size(), "The applicant is notified once");
    }

    @Test
    void unknownApplicationReturnsNotFound() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);

        mockMvc.perform(
                        post(completeUrl(9999L))
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isNotFound());
    }

    @Test
    void anonymousCannotMarkComplete() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        payHeld(poster, application);

        mockMvc.perform(post(completeUrl(application.getId())))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
    }
}

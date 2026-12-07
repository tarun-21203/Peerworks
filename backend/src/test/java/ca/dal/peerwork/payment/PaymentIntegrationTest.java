package ca.dal.peerwork.payment;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/**
 * US-39 (TDD, test-first): a poster pays for the agreed work up front and
 * PeerWork holds the amount until the work is done. The agreed amount is
 * the posting's compensation, and the booking is the ACCEPTED application.
 * Payments are simulated: no real money moves and no external service is
 * called.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PaymentIntegrationTest {

    private static final String SUCCESS_CARD = "4242424242424242";
    private static final String DECLINE_CARD = "4000000000000002";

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
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    void clean() {
        // Same FK-order cleanup as the other integration tests: the shared
        // test database holds rows from every test class.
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
        return applicationRepository.save(application);
    }

    private String payBody(Long applicationId, String cardNumber) {
        return "{\"applicationId\":"
                + applicationId
                + ",\"cardNumber\":\""
                + cardNumber
                + "\",\"expiry\":\"12/29\",\"cvc\":\"123\"}";
    }

    @Test
    void posterPaysAcceptedApplicationAndAmountIsHeld() throws Exception {
        // US-39 AC1: pay on a confirmed booking holds the agreed amount.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.status").value("HELD"))
                .andExpect(jsonPath("$.data.amount").value(20.00))
                .andExpect(jsonPath("$.data.cardLast4").value("4242"));
    }

    @Test
    void posterAndApplicantBothSeeHeldStatus() throws Exception {
        // US-39 AC1: both parties can see the payment status 'held'.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk());

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
    }

    @Test
    void declinedPaymentHoldsNothing() throws Exception {
        // US-39 AC2: a failed payment tells the poster and holds nothing.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), DECLINE_CARD)))
                .andExpect(status().isPaymentRequired());

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("NONE"));
    }

    @Test
    void bookingWithNoAgreedAmountRequestsNoPayment() throws Exception {
        // US-39 AC3: no agreed amount means no in-app payment is requested.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, BigDecimal.ZERO);
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("NO_PAYMENT_REQUIRED"));

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("NONE"));
    }

    @Test
    void onlyThePosterCanPay() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        User other = saveUser("other@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(applicant))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isForbidden());

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(other))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isForbidden());
    }

    @Test
    void pendingApplicationCannotBePaid() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.PENDING);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isConflict());
    }

    @Test
    void unknownApplicationReturnsNotFound() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(9999L, SUCCESS_CARD)))
                .andExpect(status().isNotFound());
    }

    @Test
    void payingTwiceHoldsTheAmountOnlyOnce() throws Exception {
        // Paying again returns the existing held payment instead of charging again.
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));

        org.junit.jupiter.api.Assertions.assertEquals(1, paymentRepository.count());
    }

    @Test
    void thirdPartyCannotSeePaymentStatus() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        User other = saveUser("other@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        get("/api/v1/payments/application/" + application.getId())
                                .header("Authorization", "Bearer " + tokenFor(other)))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousCannotPayOrSeePaymentStatus() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payBody(application.getId(), SUCCESS_CARD)))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/payments/application/" + application.getId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void invalidCardDetailsAreRejected() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"applicationId\":"
                                                + application.getId()
                                                + ",\"cardNumber\":\"123\",\"expiry\":\"12/29\",\"cvc\":\"123\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(
                                        "{\"applicationId\":"
                                                + application.getId()
                                                + ",\"cardNumber\":\""
                                                + SUCCESS_CARD
                                                + "\",\"expiry\":\"13/99\",\"cvc\":\"12\"}"))
                .andExpect(status().isBadRequest());
    }

    // US-39: an expired card is refused before the gateway is asked; MM/YY alone used to pass.
    @Test
    void expiredCardIsRejected() throws Exception {
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        User applicant = saveUser("applicant@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, new BigDecimal("20.00"));
        Application application = saveApplication(posting, applicant, ApplicationStatus.ACCEPTED);
        String body = "{\"applicationId\":" + application.getId()
                + ",\"cardNumber\":\"" + SUCCESS_CARD + "\",\"expiry\":\"01/20\",\"cvc\":\"123\"}";

        mockMvc.perform(
                        post("/api/v1/payments")
                                .header("Authorization", "Bearer " + tokenFor(poster))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.expiry").value("This card has expired"));

        org.junit.jupiter.api.Assertions.assertEquals(0, paymentRepository.count());
    }
}

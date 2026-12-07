package ca.dal.peerwork.payment;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.exception.DomainExceptions.PayoutDetailsRequiredException;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.payment.dto.PayoutDetailsRequest;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.service.PayoutService;
import ca.dal.peerwork.tag.Interest;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterest;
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
 * US-40 (TDD, test-first): a student sets up payout details (bank account)
 * so a confirmed booking can be paid out. Only the last four account digits
 * are kept, never the full number. A booking with an agreed amount cannot be
 * confirmed until payout details exist.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PayoutIntegrationTest {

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
    @Autowired PayoutService payoutService;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    private Interest tutoring;

    @BeforeEach
    void clean() {
        // Payout details reference users, so they go first; then the same
        // FK-order cleanup as PaymentIntegrationTest: the shared test
        // database holds rows from every test class.
        payoutRepository.deleteAll();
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
        tutoring = interestRepository.save(new Interest("Tutoring"));
    }

    private User saveUser(String email, Role role) {
        User user = new User("Test " + role, email, passwordEncoder.encode("Str0ng!Pass1"), role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }

    /** A student with an active profile: department set and one interest tag. */
    private User activeStudent(String email) {
        User user = saveUser(email, Role.STUDENT);
        profileRepository.save(new Profile(user, "Computer Science", null));
        userInterestRepository.save(new UserInterest(user.getId(), tutoring));
        return user;
    }

    /** A student with a profile but no interest tag: the profile is incomplete. */
    private User incompleteStudent(String email) {
        User user = saveUser(email, Role.STUDENT);
        profileRepository.save(new Profile(user, "Computer Science", null));
        return user;
    }

    private String payoutBody(String holder, String bank, String accountNumber) {
        return "{\"accountHolderName\":\""
                + holder
                + "\",\"bankName\":\""
                + bank
                + "\",\"accountNumber\":\""
                + accountNumber
                + "\"}";
    }

    private String validBody() {
        return payoutBody("Tarun Chauhan", "Scotiabank", "1234567890");
    }

    @Test
    void activeProfileUserSavesPayoutDetails() throws Exception {
        // US-40 AC1: an active-profile student saves payout details.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accountHolderName").value("Tarun Chauhan"))
                .andExpect(jsonPath("$.data.bankName").value("Scotiabank"))
                .andExpect(jsonPath("$.data.accountLast4").value("7890"))
                .andExpect(jsonPath("$.data.accountNumber").doesNotExist())
                .andExpect(content().string(not(containsString("1234567890"))));

        assertEquals(1, payoutRepository.count());
    }

    @Test
    void savingAgainReplacesDetails() throws Exception {
        // US-40 AC1: saving again replaces the details; still one row per user.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk());

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "RBC", "9876543210")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.bankName").value("RBC"))
                .andExpect(jsonPath("$.data.accountLast4").value("3210"));

        assertEquals(1, payoutRepository.count());
    }

    @Test
    void userWithNoProfileCannotSavePayoutDetails() throws Exception {
        // US-40 AC1: no profile means the profile is not active.
        User student = saveUser("noprofile@dal.ca", Role.STUDENT);

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isForbidden());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void userWithIncompleteProfileCannotSavePayoutDetails() throws Exception {
        // US-40 AC1: a profile with a department but no interest is not active.
        User student = incompleteStudent("half@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isForbidden());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void shortAccountNumberIsRejected() throws Exception {
        // US-40 AC1 validation: fewer than 7 digits is not a bank account number.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "Scotiabank", "123456")))
                .andExpect(status().isBadRequest());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void longAccountNumberIsRejected() throws Exception {
        // US-40 AC1 validation: more than 12 digits is not a bank account number.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "Scotiabank", "1234567890123")))
                .andExpect(status().isBadRequest());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void nonNumericAccountNumberIsRejected() throws Exception {
        // US-40 AC1 validation: letters are not a bank account number.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "Scotiabank", "1234ABCD")))
                .andExpect(status().isBadRequest());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void blankHolderNameIsRejected() throws Exception {
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("  ", "Scotiabank", "1234567890")))
                .andExpect(status().isBadRequest());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void blankBankNameIsRejected() throws Exception {
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "", "1234567890")))
                .andExpect(status().isBadRequest());

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void sevenDigitAccountNumberIsAccepted() throws Exception {
        // Border: exactly 7 digits is the shortest accepted account number.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "Scotiabank", "1234567")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountLast4").value("4567"));
    }

    @Test
    void twelveDigitAccountNumberIsAccepted() throws Exception {
        // Border: exactly 12 digits is the longest accepted account number.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "Scotiabank", "123456789012")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountLast4").value("9012"));
    }

    @Test
    void statusReflectsWhetherDetailsAreSetUp() throws Exception {
        // US-40 AC2: the confirm-time prompt reads hasDetails.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        get("/api/v1/payout-details/status")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasDetails").value(false));

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk());

        mockMvc.perform(
                        get("/api/v1/payout-details/status")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.hasDetails").value(true));
    }

    @Test
    void confirmRequiresPayoutDetailsWhenAmountIsPositive() {
        // US-40 AC2: confirming a paid booking without payout details is blocked.
        User student = activeStudent("student@dal.ca");

        assertThrows(
                PayoutDetailsRequiredException.class,
                () -> payoutService.requirePayoutDetailsForBooking(student.getId(), new BigDecimal("20.00")));
    }

    @Test
    void confirmPassesWithoutPayoutDetailsWhenNoAmount() {
        // US-40 AC2: a booking with no agreed amount needs no payout details.
        User student = activeStudent("student@dal.ca");

        assertDoesNotThrow(
                () -> payoutService.requirePayoutDetailsForBooking(student.getId(), null),
                "a booking with no agreed amount needs no payout details");
        assertDoesNotThrow(
                () ->
                        payoutService.requirePayoutDetailsForBooking(
                                student.getId(), BigDecimal.ZERO),
                "a booking with a zero agreed amount needs no payout details");
    }

    @Test
    void confirmPassesWhenPayoutDetailsExist() {
        // US-40 AC2: details set up, a paid booking can be confirmed.
        User student = activeStudent("student@dal.ca");
        payoutService.savePayoutDetails(
                student.getId(),
                new PayoutDetailsRequest("Tarun Chauhan", "Scotiabank", "1234567890"));

        assertDoesNotThrow(
                () ->
                        payoutService.requirePayoutDetailsForBooking(
                                student.getId(), new BigDecimal("20.00")));
    }

    @Test
    void getOwnDetailsReturnsMaskedValuesOnly() throws Exception {
        // US-40 AC3: only the last four digits ever leave the server.
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk());

        mockMvc.perform(
                        get("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.accountHolderName").value("Tarun Chauhan"))
                .andExpect(jsonPath("$.data.bankName").value("Scotiabank"))
                .andExpect(jsonPath("$.data.accountLast4").value("7890"))
                .andExpect(jsonPath("$.data.accountNumber").doesNotExist())
                .andExpect(content().string(not(containsString("1234567890"))));
    }

    @Test
    void getDetailsWithNoneSetUpReturnsNotFound() throws Exception {
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        get("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student)))
                .andExpect(status().isNotFound());
    }

    @Test
    void secondUserSeesOnlyTheirOwnDetails() throws Exception {
        // US-40 AC3: one user's details are never visible to another user.
        User first = activeStudent("first@dal.ca");
        User second = activeStudent("second@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(first))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk());

        mockMvc.perform(
                        get("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(second)))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminSeesOnlyTheirOwnDetails() throws Exception {
        // US-40 AC3: an admin gets their own (empty) result, never another user's.
        User student = activeStudent("student@dal.ca");
        User admin = saveUser("admin@dal.ca", Role.ADMIN);

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isOk());

        mockMvc.perform(
                        get("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(admin)))
                .andExpect(status().isNotFound());
    }

    @Test
    void anonymousCannotReadOrSavePayoutDetails() throws Exception {
        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validBody()))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/payout-details")).andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/payout-details/status"))
                .andExpect(status().isUnauthorized());
    }

    // The payout_details columns hold 100 characters; longer values used to fail with a 500.
    @Test
    void holderNameLongerThanTheColumnIsRejected() throws Exception {
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("x".repeat(101), "Scotiabank", "1234567")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.accountHolderName")
                        .value("Account holder name must be 100 characters or fewer"));

        assertEquals(0, payoutRepository.count());
    }

    @Test
    void bankNameLongerThanTheColumnIsRejected() throws Exception {
        User student = activeStudent("student@dal.ca");

        mockMvc.perform(
                        post("/api/v1/payout-details")
                                .header("Authorization", "Bearer " + tokenFor(student))
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payoutBody("Tarun Chauhan", "x".repeat(101), "1234567")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.bankName").value("Bank name must be 100 characters or fewer"));

        assertEquals(0, payoutRepository.count());
    }
}

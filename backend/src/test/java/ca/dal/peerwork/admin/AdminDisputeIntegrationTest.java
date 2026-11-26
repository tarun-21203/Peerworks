package ca.dal.peerwork.admin;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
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
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PaymentStatus;
import ca.dal.peerwork.payment.PayoutDetails;
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.MilestoneRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import com.jayway.jsonpath.JsonPath;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * US-47 (TDD, test-first): an administrator sees every open dispute with the project, both
 * people and each side's account, then releases the held payment to the applicant or refunds it
 * to the poster. The payment becomes RELEASED or REFUNDED, the dispute is closed (the project is
 * completed or cancelled) and both students are told the outcome with the administrator's note.
 * Payments are simulated: no real money moves.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminDisputeIntegrationTest {

    private static final String SUCCESS_CARD = "4242424242424242";
    private static final String DISPUTE_RESOLVED = "DISPUTE_RESOLVED";
    private static final String REASON = "The work delivered was not what we agreed.";
    private static final String RESPONSE = "I delivered everything in the scope.";
    private static final String NOTE = "The delivered work matches the agreed scope.";

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired BookingRepository bookingRepository;
    @Autowired MilestoneRepository milestoneRepository;
    @Autowired PaymentRepository paymentRepository;
    @Autowired PayoutRepository payoutRepository;
    @Autowired JwtService jwtService;

    private User admin;
    private User poster;
    private User applicant;
    private Application accepted;

    @AfterEach
    void cleanAfter() {
        // Leave no held payment or booking behind for the classes that run after this one.
        clean();
    }

    private void clean() {
        milestoneRepository.deleteAll();
        payoutRepository.deleteAll();
        paymentRepository.deleteAll();
        bookingRepository.deleteAll();
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userRepository.deleteAll();
    }

    @BeforeEach
    void setup() {
        clean();
        admin = user("Priya Admin", "priya.admin@dal.ca", Role.ADMIN);
        poster = user("Sarah Chen", "sarah@dal.ca", Role.STUDENT);
        applicant = user("John Doe", "john@dal.ca", Role.STUDENT);
        accepted = acceptedApplication(poster, applicant, "Tutor for CSCI 2110");
    }

    // AC1: see open disputes

    @Test
    void openDisputes_showProjectBothPeopleAndEachSidesAccount() throws Exception {
        long bookingId = disputedBookingId(accepted);
        respond(applicant, bookingId, RESPONSE);

        disputes(admin, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].bookingId", is((int) bookingId)))
                .andExpect(jsonPath("$[0].applicationId", is(accepted.getId().intValue())))
                .andExpect(jsonPath("$[0].postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$[0].amount", is(20.00)))
                .andExpect(jsonPath("$[0].paymentStatus", is("HELD")))
                .andExpect(jsonPath("$[0].status", is("OPEN")))
                .andExpect(jsonPath("$[0].poster.name", is("Sarah Chen")))
                .andExpect(jsonPath("$[0].poster.email", is("sarah@dal.ca")))
                .andExpect(jsonPath("$[0].applicant.name", is("John Doe")))
                .andExpect(jsonPath("$[0].applicant.email", is("john@dal.ca")))
                .andExpect(jsonPath("$[0].raisedByRole", is("POSTER")))
                .andExpect(jsonPath("$[0].reason", is(REASON)))
                .andExpect(jsonPath("$[0].raisedAt", notNullValue()))
                .andExpect(jsonPath("$[0].response", is(RESPONSE)))
                .andExpect(jsonPath("$[0].respondedByRole", is("APPLICANT")))
                .andExpect(jsonPath("$[0].respondedAt", notNullValue()))
                .andExpect(jsonPath("$[0].outcome", nullValue()));
    }

    @Test
    void openDisputes_leaveOutProjectsThatAreNotInDispute() throws Exception {
        User otherPoster = user("Mia Wong", "mia@dal.ca", Role.STUDENT);
        User otherApplicant = user("Liam Park", "liam@dal.ca", Role.STUDENT);
        Application undisputed = acceptedApplication(otherPoster, otherApplicant, "Design a logo");
        confirmedBookingId(undisputed);
        payHeld(otherPoster, undisputed);
        disputedBookingId(accepted);

        disputes(admin, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].postingTitle", is("Tutor for CSCI 2110")));
    }

    @Test
    void decidedDisputes_leaveTheOpenListAndShowInTheDecidedList() throws Exception {
        long bookingId = disputedBookingId(accepted);
        savePayoutDetails(applicant);
        resolve(admin, bookingId, "RELEASE", NOTE).andExpect(status().isOk());

        disputes(admin, "").andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(0)));
        disputes(admin, "?status=RESOLVED")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].status", is("RESOLVED")))
                .andExpect(jsonPath("$[0].outcome", is("RELEASE")))
                .andExpect(jsonPath("$[0].decisionNote", is(NOTE)))
                .andExpect(jsonPath("$[0].decidedByName", is("Priya Admin")))
                .andExpect(jsonPath("$[0].decidedAt", notNullValue()))
                .andExpect(jsonPath("$[0].reason", is(REASON)));
    }

    @Test
    void disputeDetail_showsScopeMilestonesAndWhetherTheApplicantCanBePaid() throws Exception {
        long bookingId = confirmedBookingId(accepted);
        addMilestone(accepted, "Week 1 tutoring");
        payHeld(poster, accepted);
        raiseDispute(poster, bookingId);

        dispute(admin, bookingId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bookingId", is((int) bookingId)))
                .andExpect(jsonPath("$.scope", is("Weekly tutoring")))
                .andExpect(jsonPath("$.dueDate", notNullValue()))
                .andExpect(jsonPath("$.milestones", hasSize(1)))
                .andExpect(jsonPath("$.milestones[0].title", is("Week 1 tutoring")))
                .andExpect(jsonPath("$.milestones[0].status", is("TO_DO")))
                .andExpect(jsonPath("$.applicantHasPayoutDetails", is(false)));

        savePayoutDetails(applicant);
        dispute(admin, bookingId).andExpect(jsonPath("$.applicantHasPayoutDetails", is(true)));
    }

    @Test
    void disputeDetail_unknownOrUndisputedBookingIsNotFound() throws Exception {
        long undisputed = confirmedBookingId(accepted);

        dispute(admin, 999_999L).andExpect(status().isNotFound());
        dispute(admin, undisputed).andExpect(status().isNotFound());
    }

    // AC2: decide the outcome

    @Test
    void release_releasesPaymentCompletesProjectAndClosesDispute() throws Exception {
        long bookingId = disputedBookingId(accepted);
        savePayoutDetails(applicant);

        resolve(admin, bookingId, "RELEASE", "  " + NOTE + "  ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")))
                .andExpect(jsonPath("$.outcome", is("RELEASE")))
                .andExpect(jsonPath("$.paymentStatus", is("RELEASED")))
                .andExpect(jsonPath("$.decisionNote", is(NOTE)));

        assertEquals(PaymentStatus.RELEASED, paymentStatusOf(accepted));
        project(applicant, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("COMPLETED")))
                .andExpect(jsonPath("$.data.booking.status", is("COMPLETED")));
        assertNotNull(
                applicationRepository.findById(accepted.getId()).orElseThrow().getCompletedAt(),
                "A released project is completed, so both students can review each other");
    }

    @Test
    void refund_refundsPaymentAndCancelsProject() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "REFUND", NOTE)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RESOLVED")))
                .andExpect(jsonPath("$.outcome", is("REFUND")))
                .andExpect(jsonPath("$.paymentStatus", is("REFUNDED")));

        assertEquals(PaymentStatus.REFUNDED, paymentStatusOf(accepted));
        project(poster, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("CANCELLED")))
                .andExpect(jsonPath("$.data.booking.status", is("CANCELLED")));
        assertNull(
                applicationRepository.findById(accepted.getId()).orElseThrow().getCompletedAt(),
                "A refunded project is not completed");
    }

    @Test
    void release_withoutApplicantPayoutDetailsConflictsAndKeepsTheDisputeOpen() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "RELEASE", NOTE)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is(
                        "John Doe has not set up payout details yet, so the payment cannot be released to them.")));

        assertEquals(PaymentStatus.HELD, paymentStatusOf(accepted));
        project(poster, accepted).andExpect(jsonPath("$.data.status", is("IN_DISPUTE")));
        assertEquals(0, notificationsOf(poster, DISPUTE_RESOLVED).size(), "Nothing was decided");
    }

    @Test
    void decidingTwiceConflictsAndKeepsTheFirstOutcome() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "REFUND", NOTE).andExpect(status().isOk());
        savePayoutDetails(applicant);
        resolve(admin, bookingId, "RELEASE", "Changed my mind.")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is("This dispute has already been decided.")));

        assertEquals(PaymentStatus.REFUNDED, paymentStatusOf(accepted));
        assertEquals(1, notificationsOf(poster, DISPUTE_RESOLVED).size(), "One decision, one notification");
    }

    @Test
    void decidingAProjectThatIsNotInDisputeConflicts() throws Exception {
        long bookingId = confirmedBookingId(accepted);
        payHeld(poster, accepted);

        resolve(admin, bookingId, "REFUND", NOTE)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is("There is no open dispute on this booking.")));

        assertEquals(PaymentStatus.HELD, paymentStatusOf(accepted));
    }

    @Test
    void decidingAnUnknownBookingIsNotFound() throws Exception {
        resolve(admin, 999_999L, "REFUND", NOTE).andExpect(status().isNotFound());
    }

    @Test
    void decision_needsAKnownOutcomeAndANote() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "SPLIT", NOTE)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.outcome", notNullValue()));
        resolve(admin, bookingId, "REFUND", "   ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.note", notNullValue()));
        resolve(admin, bookingId, "REFUND", "x".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.note", notNullValue()));

        assertEquals(PaymentStatus.HELD, paymentStatusOf(accepted));
    }

    @Test
    void decision_clearsAPendingRequestToCancel() throws Exception {
        long bookingId = confirmedBookingId(accepted);
        payHeld(poster, accepted);
        mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/cancellation")
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"I can no longer do this.\"}"))
                .andExpect(status().isOk());
        raiseDispute(poster, bookingId);

        resolve(admin, bookingId, "REFUND", NOTE).andExpect(status().isOk());

        project(poster, accepted)
                .andExpect(jsonPath("$.data.status", is("CANCELLED")))
                .andExpect(jsonPath("$.data.cancellation", nullValue()));
    }

    @Test
    void studentsCannotSeeOrDecideDisputes() throws Exception {
        long bookingId = disputedBookingId(accepted);

        disputes(poster, "").andExpect(status().isForbidden());
        dispute(poster, bookingId).andExpect(status().isForbidden());
        resolve(poster, bookingId, "REFUND", NOTE).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/disputes")).andExpect(status().isUnauthorized());

        assertEquals(PaymentStatus.HELD, paymentStatusOf(accepted));
    }

    // AC3: both are told

    @Test
    void release_notifiesBothStudentsWithTheOutcomeAndNote() throws Exception {
        long bookingId = disputedBookingId(accepted);
        savePayoutDetails(applicant);

        resolve(admin, bookingId, "RELEASE", NOTE).andExpect(status().isOk());

        Notification toApplicant = onlyNotification(applicant);
        Notification toPoster = onlyNotification(poster);
        assertEquals(accepted.getId(), toApplicant.getRelatedId());
        assertEquals(accepted.getId(), toPoster.getRelatedId());
        assertEquals(
                "An administrator decided the dispute about \"Tutor for CSCI 2110\": the payment of 20.00"
                        + " was released to you. Note: " + NOTE,
                toApplicant.getMessage());
        assertEquals(
                "An administrator decided the dispute about \"Tutor for CSCI 2110\": the payment of 20.00"
                        + " was released to John Doe. Note: " + NOTE,
                toPoster.getMessage());
    }

    @Test
    void refund_notifiesBothStudentsWithTheOutcomeAndNote() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "REFUND", NOTE).andExpect(status().isOk());

        assertEquals(
                "An administrator decided the dispute about \"Tutor for CSCI 2110\": the payment of 20.00"
                        + " was refunded to you. Note: " + NOTE,
                onlyNotification(poster).getMessage());
        assertEquals(
                "An administrator decided the dispute about \"Tutor for CSCI 2110\": the payment of 20.00"
                        + " was refunded to Sarah Chen. Note: " + NOTE,
                onlyNotification(applicant).getMessage());
    }

    @Test
    void theProjectPageShowsTheDecisionToBothStudents() throws Exception {
        long bookingId = disputedBookingId(accepted);

        resolve(admin, bookingId, "REFUND", NOTE).andExpect(status().isOk());

        for (User member : List.of(poster, applicant)) {
            project(member, accepted)
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.booking.disputeReason", is(REASON)))
                    .andExpect(jsonPath("$.data.booking.disputeOutcome", is("REFUND")))
                    .andExpect(jsonPath("$.data.booking.disputeDecisionNote", is(NOTE)))
                    .andExpect(jsonPath("$.data.booking.disputeDecidedAt", notNullValue()));
        }
    }

    // helpers

    private Notification onlyNotification(User user) {
        List<Notification> resolved = notificationsOf(user, DISPUTE_RESOLVED);
        assertEquals(1, resolved.size(), user.getName() + " must get one dispute decision notification");
        assertTrue(resolved.get(0).getMessage().startsWith("An administrator decided"));
        return resolved.get(0);
    }

    private long disputedBookingId(Application application) throws Exception {
        long bookingId = confirmedBookingId(application);
        payHeld(application.getPosting().getPoster(), application);
        raiseDispute(application.getPosting().getPoster(), bookingId);
        return bookingId;
    }

    private void raiseDispute(User user, long bookingId) throws Exception {
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/dispute")
                        .header("Authorization", "Bearer " + tokenFor(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"" + REASON + "\"}"))
                .andExpect(status().isOk());
        notificationRepository.deleteAll();
    }

    private void respond(User user, long bookingId, String response) throws Exception {
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/dispute/respond")
                        .header("Authorization", "Bearer " + tokenFor(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"response\":\"" + response + "\"}"))
                .andExpect(status().isOk());
        notificationRepository.deleteAll();
    }

    private long confirmedBookingId(Application application) throws Exception {
        User owner = application.getPosting().getPoster();
        String body = mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/bookings")
                        .header("Authorization", "Bearer " + tokenFor(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scope\":\"Weekly tutoring\",\"dueDate\":\""
                                + LocalDate.now().plusDays(14) + "\",\"amount\":20.00}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long bookingId = ((Number) JsonPath.read(body, "$.data.id")).longValue();
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + tokenFor(application.getApplicant())))
                .andExpect(status().isOk());
        notificationRepository.deleteAll();
        return bookingId;
    }

    private void addMilestone(Application application, String title) throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/milestones")
                        .header("Authorization", "Bearer " + tokenFor(application.getPosting().getPoster()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"dueDate\":\""
                                + LocalDate.now().plusDays(7) + "\"}"))
                .andExpect(status().isCreated());
    }

    /** Pays the agreed amount so the application has a HELD payment. */
    private void payHeld(User user, Application application) throws Exception {
        mockMvc.perform(post("/api/v1/payments")
                        .header("Authorization", "Bearer " + tokenFor(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"applicationId\":" + application.getId()
                                + ",\"cardNumber\":\"" + SUCCESS_CARD + "\",\"expiry\":\"12/29\",\"cvc\":\"123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("HELD"));
    }

    /** Gives the applicant payout details so a held payment can be released to them. */
    private void savePayoutDetails(User user) {
        payoutRepository.save(new PayoutDetails(user, user.getName(), "Scotiabank", "7890"));
    }

    private PaymentStatus paymentStatusOf(Application application) {
        return paymentRepository.findByApplicationId(application.getId()).orElseThrow().getStatus();
    }

    private ResultActions disputes(User user, String query) throws Exception {
        return mockMvc.perform(get("/api/v1/admin/disputes" + query)
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions dispute(User user, long bookingId) throws Exception {
        return mockMvc.perform(get("/api/v1/admin/disputes/" + bookingId)
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions resolve(User user, long bookingId, String outcome, String note) throws Exception {
        return mockMvc.perform(post("/api/v1/admin/disputes/" + bookingId + "/resolve")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"outcome\":\"" + outcome + "\",\"note\":\"" + note + "\"}"));
    }

    private ResultActions project(User user, Application application) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + application.getId() + "/project")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private List<Notification> notificationsOf(User user, String type) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId()).stream()
                .filter(n -> type.equals(n.getType()))
                .toList();
    }

    private Application acceptedApplication(User owner, User student, String title) {
        Posting posting = new Posting(
                owner,
                title,
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        posting.setStatus(PostingStatus.FILLED);
        posting = postingRepository.save(posting);
        Application application = new Application(posting, student, "I can help.");
        application.setStatus(ApplicationStatus.ACCEPTED);
        return applicationRepository.save(application);
    }

    private User user(String name, String email, Role role) {
        User user = new User(name, email, "hash", role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }
}

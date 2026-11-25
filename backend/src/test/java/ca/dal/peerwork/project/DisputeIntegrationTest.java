package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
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
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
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
 * US-42 (TDD, test-first): either party raises a dispute about a held payment, the project
 * becomes in dispute and the other side is told; the other side can add their own account; while
 * a dispute is open the payment stays held and it cannot be released. Resolution is US-47, not
 * this story. Payments are simulated: no real money moves.
 */
@SpringBootTest
@AutoConfigureMockMvc
class DisputeIntegrationTest {

    private static final String SUCCESS_CARD = "4242424242424242";
    private static final String DISPUTE_RAISED = "DISPUTE_RAISED";
    private static final String DISPUTE_RESPONDED = "DISPUTE_RESPONDED";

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

    private User poster;
    private User applicant;
    private User outsider;
    private Application accepted;

    @AfterEach
    void cleanAfter() {
        // The milestone tests clean without deleting payments, so a held payment left behind
        // here would break their cleanup with a foreign-key violation. Leave nothing.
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
        poster = student("Sarah Chen", "sarah@dal.ca");
        applicant = student("John Doe", "john@dal.ca");
        outsider = student("Alex Kim", "alex@dal.ca");

        Posting posting = new Posting(
                poster,
                "Tutor for CSCI 2110",
                "Help with weekly tutoring.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        posting.setStatus(PostingStatus.FILLED);
        posting = postingRepository.save(posting);

        accepted = new Application(posting, applicant, "I can help.");
        accepted.setStatus(ApplicationStatus.ACCEPTED);
        accepted = applicationRepository.save(accepted);
    }

    // AC1: raise a dispute

    @Test
    void posterRaisesDispute_setsInDisputeAndNotifiesApplicant() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        dispute(poster, bookingId, "{\"reason\":\"The work delivered was not what we agreed.\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.disputeReason", is("The work delivered was not what we agreed.")))
                .andExpect(jsonPath("$.data.disputeResponse", nullValue()));

        project(applicant, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.booking.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.booking.disputeReason", is("The work delivered was not what we agreed.")));

        List<Notification> forApplicant = notificationsOf(applicant, DISPUTE_RAISED);
        assertEquals(1, forApplicant.size(), "The applicant must get one dispute notification");
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());
        assertEquals(0, notificationsOf(poster, DISPUTE_RAISED).size(), "The raiser is not notified");

        mockMvc.perform(get("/api/v1/payments/application/" + accepted.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("HELD")));
    }

    @Test
    void applicantCanRaiseDisputeToo() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        dispute(applicant, bookingId, "{\"reason\":\"The poster has not answered my messages.\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")));

        List<Notification> forPoster = notificationsOf(poster, DISPUTE_RAISED);
        assertEquals(1, forPoster.size(), "The poster must get one dispute notification");
        assertEquals(accepted.getId(), forPoster.get(0).getRelatedId());
    }

    @Test
    void raiseDispute_withoutHeldPaymentConflicts() throws Exception {
        long bookingId = confirmedBookingId();

        dispute(poster, bookingId, "{\"reason\":\"Something is wrong.\"}")
                .andExpect(status().isConflict());

        project(poster, accepted).andExpect(jsonPath("$.data.status", is("IN_PROGRESS")));
        assertEquals(0, notificationsOf(applicant, DISPUTE_RAISED).size(), "No dispute notification");
    }

    @Test
    void raiseDispute_onProposedBookingConflicts() throws Exception {
        long bookingId = proposedBookingId();
        payHeld(poster, accepted);

        dispute(poster, bookingId, "{\"reason\":\"Something is wrong.\"}")
                .andExpect(status().isConflict());

        project(poster, accepted).andExpect(jsonPath("$.data.status", is("BOOKING_PROPOSED")));
    }

    @Test
    void raiseDispute_onReleasedPaymentConflicts() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);
        savePayoutDetails(applicant);
        mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/payments/application/" + accepted.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(jsonPath("$.data.status", is("RELEASED")));

        dispute(poster, bookingId, "{\"reason\":\"Something is wrong.\"}")
                .andExpect(status().isConflict());
    }

    @Test
    void raiseDispute_onlyProjectMembers() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        dispute(outsider, bookingId, "{\"reason\":\"Something is wrong.\"}")
                .andExpect(status().isForbidden());

        project(poster, accepted).andExpect(jsonPath("$.data.status", is("IN_PROGRESS")));
    }

    @Test
    void raiseDispute_blankReasonIsFieldError() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        dispute(poster, bookingId, "{\"reason\":\"\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.reason", notNullValue()));

        project(poster, accepted).andExpect(jsonPath("$.data.status", is("IN_PROGRESS")));
    }

    @Test
    void raiseDisputeTwiceIsIdempotent() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        dispute(poster, bookingId, "{\"reason\":\"The work delivered was not what we agreed.\"}")
                .andExpect(status().isOk());
        dispute(poster, bookingId, "{\"reason\":\"A different reason.\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.disputeReason", is("The work delivered was not what we agreed.")));

        assertEquals(1, notificationsOf(applicant, DISPUTE_RAISED).size(), "The applicant is notified once");
    }

    @Test
    void raiseDispute_unknownBooking() throws Exception {
        dispute(poster, 999_999L, "{\"reason\":\"Something is wrong.\"}")
                .andExpect(status().isNotFound());
    }

    @Test
    void raiseDispute_anonymous() throws Exception {
        long bookingId = confirmedBookingId();
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/dispute")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Something is wrong.\"}"))
                .andExpect(status().isUnauthorized());
    }

    // AC2: the other side responds

    @Test
    void otherSideRespondsAndRaiserIsNotified() throws Exception {
        long bookingId = disputedBookingId();

        respond(applicant, bookingId, "{\"response\":\"The work matches the scope; the delay was the review step.\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.disputeReason", is("The work delivered was not what we agreed.")))
                .andExpect(jsonPath("$.data.disputeResponse", is("The work matches the scope; the delay was the review step.")));

        project(poster, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data.booking.disputeResponse", is("The work matches the scope; the delay was the review step.")));

        List<Notification> forPoster = notificationsOf(poster, DISPUTE_RESPONDED);
        assertEquals(1, forPoster.size(), "The raiser must get one response notification");
        assertEquals(accepted.getId(), forPoster.get(0).getRelatedId());
    }

    @Test
    void raiserCannotRespondToOwnDispute() throws Exception {
        long bookingId = disputedBookingId();

        respond(poster, bookingId, "{\"response\":\"My own account.\"}")
                .andExpect(status().isConflict());

        project(poster, accepted)
                .andExpect(jsonPath("$.data.booking.disputeResponse", nullValue()));
    }

    @Test
    void secondResponseConflicts() throws Exception {
        long bookingId = disputedBookingId();
        respond(applicant, bookingId, "{\"response\":\"My account.\"}").andExpect(status().isOk());

        respond(applicant, bookingId, "{\"response\":\"Another account.\"}")
                .andExpect(status().isConflict());

        project(poster, accepted)
                .andExpect(jsonPath("$.data.booking.disputeResponse", is("My account.")));
        assertEquals(1, notificationsOf(poster, DISPUTE_RESPONDED).size(), "The raiser is notified once");
    }

    @Test
    void respondWhenNotDisputedConflicts() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);

        respond(applicant, bookingId, "{\"response\":\"My account.\"}")
                .andExpect(status().isConflict());
    }

    @Test
    void respond_blankResponseIsFieldError() throws Exception {
        long bookingId = disputedBookingId();

        respond(applicant, bookingId, "{\"response\":\"\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.response", notNullValue()));
    }

    // AC3: the payment stays held while a dispute is open

    @Test
    void releaseBlockedWhileDisputeIsOpen() throws Exception {
        long bookingId = disputedBookingId();
        savePayoutDetails(applicant);

        mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/v1/payments/application/" + accepted.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("HELD")));
        assertEquals(1, paymentRepository.count(), "The held payment stays held");
    }

    private long disputedBookingId() throws Exception {
        long bookingId = confirmedBookingId();
        payHeld(poster, accepted);
        dispute(poster, bookingId, "{\"reason\":\"The work delivered was not what we agreed.\"}")
                .andExpect(status().isOk());
        notificationRepository.deleteAll();
        return bookingId;
    }

    private long confirmedBookingId() throws Exception {
        long bookingId = proposedBookingId();
        mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/confirm")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk());
        notificationRepository.deleteAll();
        return bookingId;
    }

    private long proposedBookingId() throws Exception {
        String body = mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/bookings")
                        .header("Authorization", "Bearer " + tokenFor(poster))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scope\":\"Weekly tutoring\",\"dueDate\":\""
                                + LocalDate.now().plusDays(14) + "\",\"amount\":20.00}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        notificationRepository.deleteAll();
        return ((Number) JsonPath.read(body, "$.data.id")).longValue();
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
    private void savePayoutDetails(User applicant) {
        payoutRepository.save(
                new ca.dal.peerwork.payment.PayoutDetails(applicant, "Tarun Chauhan", "Scotiabank", "7890"));
    }

    private ResultActions dispute(User user, long bookingId, String json) throws Exception {
        return mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/dispute")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    private ResultActions respond(User user, long bookingId, String json) throws Exception {
        return mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/dispute/respond")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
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

    private User student(String name, String email) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String tokenFor(User user) {
        return jwtService.generateToken(user).token();
    }
}

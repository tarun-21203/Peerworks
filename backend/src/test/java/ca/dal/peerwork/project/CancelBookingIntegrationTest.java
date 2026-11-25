package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.Notification;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.payment.Payment;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PaymentStatus;
import ca.dal.peerwork.payment.PayoutDetails;
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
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
 * US-38: either person on an in-progress project asks to cancel it with a reason, the other
 * agrees (or not), and a cancelled project refunds any held payment to the poster.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CancelBookingIntegrationTest {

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
    private Booking booking;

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

        booking = bookingWithStatus(BookingStatus.CONFIRMED);
    }

    @AfterEach
    void clean() {
        milestoneRepository.deleteAll();
        bookingRepository.deleteAll();
        paymentRepository.deleteAll();
        notificationRepository.deleteAll();
        payoutRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: request to cancel

    @Test
    void requestCancel_byThePoster_asksTheApplicantToAgree() throws Exception {
        requestCancel(poster, "My course schedule changed.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.data.cancellation.requestedBy", is("POSTER")))
                .andExpect(jsonPath("$.data.cancellation.reason", is("My course schedule changed.")))
                .andExpect(jsonPath("$.data.cancellation.requestedAt", notNullValue()));

        List<Notification> forApplicant = notificationsOf(applicant);
        assertEquals(1, forApplicant.size());
        assertEquals("CANCELLATION_REQUESTED", forApplicant.get(0).getType());
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());
        assertEquals(0, notificationsOf(poster).size());

        project(applicant)
                .andExpect(jsonPath("$.data.cancellation.requestedBy", is("POSTER")))
                .andExpect(jsonPath("$.data.cancellation.reason", is("My course schedule changed.")));
    }

    @Test
    void requestCancel_byTheApplicant_asksThePosterToAgree() throws Exception {
        requestCancel(applicant, "I have a family emergency.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.cancellation.requestedBy", is("APPLICANT")));

        List<Notification> forPoster = notificationsOf(poster);
        assertEquals(1, forPoster.size());
        assertEquals("CANCELLATION_REQUESTED", forPoster.get(0).getType());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void requestCancel_needsAShortReason() throws Exception {
        requestCancel(poster, "  ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.reason", notNullValue()));
        requestCancel(poster, "x".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.reason", notNullValue()));

        project(poster).andExpect(jsonPath("$.data.cancellation", nullValue()));
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void requestCancel_onlyWhileTheProjectIsInProgress() throws Exception {
        booking.setStatus(BookingStatus.PROPOSED);
        bookingRepository.save(booking);

        requestCancel(poster, "Plans changed.").andExpect(status().isConflict());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void requestCancel_secondRequestWhileOneIsOpenIsAConflict() throws Exception {
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());
        requestCancel(applicant, "Me too.").andExpect(status().isConflict());

        project(poster).andExpect(jsonPath("$.data.cancellation.requestedBy", is("POSTER")));
    }

    @Test
    void requestCancel_notForAnyoneElse() throws Exception {
        requestCancel(outsider, "Plans changed.").andExpect(status().isForbidden());
        mockMvc.perform(post(cancellationUrl())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reasonJson("Plans changed.")))
                .andExpect(status().isUnauthorized());
        assertNull(reload().getCancelRequestedBy());
    }

    // AC2: agree to cancel

    @Test
    void agree_cancelsTheProjectAndRefundsTheHeldPayment() throws Exception {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        requestCancel(poster, "My course schedule changed.").andExpect(status().isOk());

        agree(applicant)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("CANCELLED")))
                .andExpect(jsonPath("$.data.booking.status", is("CANCELLED")));

        assertEquals(PaymentStatus.REFUNDED, paymentRepository.findByApplicationId(accepted.getId())
                .orElseThrow()
                .getStatus());
        List<Notification> forPoster = notificationsOf(poster);
        assertEquals(1, forPoster.size());
        assertEquals("PROJECT_CANCELLED", forPoster.get(0).getType());
        project(poster).andExpect(jsonPath("$.data.status", is("CANCELLED")));
    }

    @Test
    void agree_withNoPaymentHeldStillCancels() throws Exception {
        requestCancel(applicant, "I have a family emergency.").andExpect(status().isOk());

        agree(poster).andExpect(status().isOk()).andExpect(jsonPath("$.data.status", is("CANCELLED")));
        assertEquals(0, paymentRepository.count());
    }

    @Test
    void agree_theRequesterCannotAgreeToTheirOwnRequest() throws Exception {
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());

        agree(poster).andExpect(status().isForbidden());
        agree(outsider).andExpect(status().isForbidden());
        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
    }

    @Test
    void agree_withoutARequestIsAConflict() throws Exception {
        agree(applicant).andExpect(status().isConflict());
        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
    }

    @Test
    void decline_keepsTheProjectGoingAndTellsTheRequester() throws Exception {
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());

        decline(applicant)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.data.cancellation", nullValue()));

        List<Notification> forPoster = notificationsOf(poster);
        assertEquals(1, forPoster.size());
        assertEquals("CANCELLATION_DECLINED", forPoster.get(0).getType());
        decline(applicant).andExpect(status().isConflict());
    }

    @Test
    void decline_theRequesterCannotDeclineTheirOwnRequest() throws Exception {
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());
        decline(poster).andExpect(status().isForbidden());
        assertEquals(poster.getId(), reload().getCancelRequestedBy().getId());
    }

    // AC3: completed projects cannot be cancelled

    @Test
    void completedProject_cannotBeCancelled() throws Exception {
        booking.setStatus(BookingStatus.COMPLETED);
        bookingRepository.save(booking);

        project(poster).andExpect(jsonPath("$.data.status", is("COMPLETED")));
        requestCancel(poster, "Plans changed.").andExpect(status().isConflict());
        requestCancel(applicant, "Plans changed.").andExpect(status().isConflict());
        assertEquals(BookingStatus.COMPLETED, reload().getStatus());
    }

    // A cancelled project is closed: its milestones are frozen and no new booking is sent.

    @Test
    void cancelledProject_milestonesCanNoLongerChange() throws Exception {
        Milestone milestone = milestoneRepository.save(
                new Milestone(booking, "Week 1 lesson plan", LocalDate.now().plusDays(7)));
        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepository.save(booking);

        mockMvc.perform(put("/api/v1/milestones/" + milestone.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Week 1 notes\",\"dueDate\":\"" + LocalDate.now().plusDays(7) + "\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/v1/milestones/" + milestone.getId() + "/done")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isConflict());
        assertEquals(MilestoneStatus.TO_DO, milestoneRepository.findById(milestone.getId()).orElseThrow().getStatus());
    }

    @Test
    void cancelledProject_cannotGetANewBooking() throws Exception {
        booking.setStatus(BookingStatus.CANCELLED);
        bookingRepository.save(booking);

        mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/bookings")
                        .header("Authorization", "Bearer " + tokenFor(poster))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scope\":\"Try again\",\"dueDate\":\"" + LocalDate.now().plusDays(30) + "\"}"))
                .andExpect(status().isConflict());
        assertEquals(1, bookingRepository.count());
    }

    // Escrow stays consistent: a refunded payment is never released, and a released one is never refunded.

    @Test
    void refundedPayment_cannotThenBeReleased() throws Exception {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());
        agree(applicant).andExpect(status().isOk());
        // Payout details are on file, so only the refund can stop the release.
        payoutRepository.save(new PayoutDetails(applicant, "John Doe", "Scotiabank", "7890"));

        mockMvc.perform(post("/api/v1/payments/application/" + accepted.getId() + "/complete")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isConflict());
        assertEquals(PaymentStatus.REFUNDED, paymentStatus());
    }

    @Test
    void releasedPayment_projectCannotThenBeCancelled() throws Exception {
        Payment payment = new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242");
        payment.release();
        paymentRepository.save(payment);

        requestCancel(poster, "Plans changed.").andExpect(status().isConflict());
        assertNull(reload().getCancelRequestedBy());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void releasedWhileARequestIsOpen_agreeingIsAConflict() throws Exception {
        Payment payment = paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());
        payment.release();
        paymentRepository.save(payment);

        agree(applicant).andExpect(status().isConflict());
        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
        assertEquals(PaymentStatus.RELEASED, paymentStatus());
    }

    // US-42 AC3: a project in dispute cannot be cancelled until an administrator decides.

    @Test
    void disputedProject_cannotBeCancelled() throws Exception {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        raiseDispute(poster).andExpect(status().isOk());

        requestCancel(applicant, "Plans changed.")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is(IN_DISPUTE_MESSAGE)));
        assertNull(reload().getCancelRequestedBy());
        assertEquals(BookingStatus.IN_DISPUTE, reload().getStatus());
    }

    @Test
    void disputeRaisedWhileARequestIsOpen_agreeingIsAConflict() throws Exception {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        requestCancel(poster, "Plans changed.").andExpect(status().isOk());
        raiseDispute(applicant).andExpect(status().isOk());

        agree(applicant)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is(IN_DISPUTE_MESSAGE)));
        assertEquals(BookingStatus.IN_DISPUTE, reload().getStatus());
        assertEquals(PaymentStatus.HELD, paymentStatus());
    }

    @Test
    void disputedProject_isNotClosed_soItsMilestonesStillChange() throws Exception {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
        Milestone milestone = milestoneRepository.save(
                new Milestone(booking, "Week 1 lesson plan", LocalDate.now().plusDays(7)));
        raiseDispute(poster).andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/milestones/" + milestone.getId() + "/done")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk());
        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION,
                milestoneRepository.findById(milestone.getId()).orElseThrow().getStatus());
    }

    // Helpers

    private static final String IN_DISPUTE_MESSAGE =
            "This project is in dispute. Nothing can change until an administrator decides.";

    private ResultActions raiseDispute(User user) throws Exception {
        return mockMvc.perform(post("/api/v1/bookings/" + booking.getId() + "/dispute")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(reasonJson("The work delivered was not what we agreed.")));
    }

    private PaymentStatus paymentStatus() {
        return paymentRepository.findByApplicationId(accepted.getId()).orElseThrow().getStatus();
    }

    private Booking bookingWithStatus(BookingStatus status) {
        Booking saved = new Booking(accepted, "Weekly tutoring for 4 weeks", LocalDate.now().plusDays(30), null);
        saved.setStatus(status);
        return bookingRepository.save(saved);
    }

    private Booking reload() {
        return bookingRepository.findById(booking.getId()).orElseThrow();
    }

    private String cancellationUrl() {
        return "/api/v1/applications/" + accepted.getId() + "/cancellation";
    }

    private ResultActions requestCancel(User user, String reason) throws Exception {
        return mockMvc.perform(post(cancellationUrl())
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(reasonJson(reason)));
    }

    private ResultActions agree(User user) throws Exception {
        return mockMvc.perform(post(cancellationUrl() + "/agree")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions decline(User user) throws Exception {
        return mockMvc.perform(post(cancellationUrl() + "/decline")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions project(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project")
                        .header("Authorization", "Bearer " + tokenFor(user)))
                .andExpect(status().isOk());
    }

    private List<Notification> notificationsOf(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId());
    }

    private static String reasonJson(String reason) {
        return "{\"reason\":\"" + reason + "\"}";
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

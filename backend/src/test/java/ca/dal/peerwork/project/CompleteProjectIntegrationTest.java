package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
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
 * US-36: the poster marks an in-progress project complete once every milestone, if there are any,
 * is complete. The applicant is told, a held payment is released to them (US-41), and the
 * completed project's milestones are locked.
 */
@SpringBootTest
@AutoConfigureMockMvc
class CompleteProjectIntegrationTest {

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
                new BigDecimal("80.00"));
        posting.setStatus(PostingStatus.FILLED);
        posting = postingRepository.save(posting);

        accepted = new Application(posting, applicant, "I can help.");
        accepted.setStatus(ApplicationStatus.ACCEPTED);
        accepted = applicationRepository.save(accepted);

        booking = confirmedBooking(null);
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

    // AC1: complete the project

    @Test
    void complete_withEveryMilestoneComplete_completesItAndTellsTheApplicant() throws Exception {
        milestone("Week 1 lesson plan", MilestoneStatus.COMPLETE);
        milestone("Week 2 quiz", MilestoneStatus.COMPLETE);

        complete(poster)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("COMPLETED")))
                .andExpect(jsonPath("$.data.booking.status", is("COMPLETED")))
                .andExpect(jsonPath("$.data.milestones.length()", is(2)));

        assertEquals(BookingStatus.COMPLETED, reload().getStatus());
        List<Notification> forApplicant = notificationsOf(applicant);
        assertEquals(1, forApplicant.size());
        assertEquals("PROJECT_COMPLETED", forApplicant.get(0).getType());
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());
        assertEquals(0, notificationsOf(poster).size());
        project(applicant).andExpect(jsonPath("$.data.status", is("COMPLETED")));
    }

    @Test
    void complete_withNoMilestonesAtAll_completesIt() throws Exception {
        complete(poster).andExpect(status().isOk()).andExpect(jsonPath("$.data.status", is("COMPLETED")));
        assertEquals(BookingStatus.COMPLETED, reload().getStatus());
    }

    // AC2: open milestones first

    @Test
    void complete_withOpenMilestones_isRefusedAndNamesThem() throws Exception {
        milestone("Week 1 lesson plan", MilestoneStatus.COMPLETE);
        milestone("Week 2 quiz", MilestoneStatus.TO_DO);
        milestone("Week 3 review", MilestoneStatus.AWAITING_CONFIRMATION);

        complete(poster)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("Week 2 quiz")))
                .andExpect(jsonPath("$.message", containsString("Week 3 review")))
                .andExpect(jsonPath("$.message", not(containsString("Week 1 lesson plan"))));

        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
        assertEquals(0, notificationsOf(applicant).size());
    }

    // AC3: completed projects are locked

    @Test
    void completedProject_milestonesCanNoLongerBeAddedOrChanged() throws Exception {
        Milestone done = milestone("Week 1 lesson plan", MilestoneStatus.COMPLETE);
        complete(poster).andExpect(status().isOk());

        for (User member : List.of(poster, applicant)) {
            mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/milestones")
                            .header("Authorization", "Bearer " + tokenFor(member))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(milestoneJson("Extra session")))
                    .andExpect(status().isConflict());
            mockMvc.perform(put("/api/v1/milestones/" + done.getId())
                            .header("Authorization", "Bearer " + tokenFor(member))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(milestoneJson("Week 1 notes")))
                    .andExpect(status().isConflict());
        }
        assertEquals(1, milestoneRepository.count());
        assertEquals("Week 1 lesson plan", milestoneRepository.findById(done.getId()).orElseThrow().getTitle());
    }

    // Only the poster, only an in-progress project

    @Test
    void complete_onlyThePoster() throws Exception {
        complete(applicant).andExpect(status().isForbidden());
        complete(outsider).andExpect(status().isForbidden());
        mockMvc.perform(post(completeUrl())).andExpect(status().isUnauthorized());

        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void complete_onlyWhileTheProjectIsInProgress() throws Exception {
        booking.setStatus(BookingStatus.PROPOSED);
        bookingRepository.save(booking);
        complete(poster).andExpect(status().isConflict());

        booking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.save(booking);
        complete(poster).andExpect(status().isOk());
        complete(poster).andExpect(status().isConflict());
        assertEquals(1, notificationsOf(applicant).size());
    }

    @Test
    void complete_whileACancelRequestIsWaiting_isRefused() throws Exception {
        mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/cancellation")
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Plans changed.\"}"))
                .andExpect(status().isOk());

        complete(poster).andExpect(status().isConflict());
        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
    }

    // US-41: completing the project releases the held payment

    @Test
    void complete_releasesTheHeldPaymentAndBothAreTold() throws Exception {
        useAgreedAmount();
        heldPayment();
        payoutRepository.save(new PayoutDetails(applicant, "John Doe", "Scotiabank", "7890"));

        complete(poster).andExpect(status().isOk()).andExpect(jsonPath("$.data.status", is("COMPLETED")));

        assertEquals(PaymentStatus.RELEASED, paymentStatus());
        assertEquals(1, notificationsOf(poster, "PAYMENT_RELEASED").size());
        assertEquals(1, notificationsOf(applicant, "PAYMENT_RELEASED").size());
        assertEquals(1, notificationsOf(applicant, "PROJECT_COMPLETED").size());
    }

    @Test
    void complete_withoutPayoutDetails_isRefusedAndNothingChanges() throws Exception {
        useAgreedAmount();
        heldPayment();

        complete(poster).andExpect(status().isConflict());

        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
        assertEquals(PaymentStatus.HELD, paymentStatus());
        assertEquals(0, notificationsOf(poster).size());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void complete_withAnAgreedAmountNotYetPaid_isRefused() throws Exception {
        useAgreedAmount();

        complete(poster).andExpect(status().isConflict());
        assertEquals(BookingStatus.CONFIRMED, reload().getStatus());
    }

    // US-42 AC3: a project in dispute cannot be completed

    @Test
    void complete_whileInDispute_isRefused() throws Exception {
        useAgreedAmount();
        heldPayment();
        payoutRepository.save(new PayoutDetails(applicant, "John Doe", "Scotiabank", "7890"));
        mockMvc.perform(post("/api/v1/bookings/" + booking.getId() + "/dispute")
                        .header("Authorization", "Bearer " + tokenFor(applicant))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"The poster has not answered my messages.\"}"))
                .andExpect(status().isOk());

        complete(poster)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message",
                        is("This project is in dispute. Nothing can change until an administrator decides.")));
        assertEquals(BookingStatus.IN_DISPUTE, reload().getStatus());
        assertEquals(PaymentStatus.HELD, paymentStatus());
    }

    // Helpers

    private Booking confirmedBooking(BigDecimal amount) {
        Booking saved = new Booking(accepted, "Weekly tutoring for 4 weeks", LocalDate.now().plusDays(30), amount);
        saved.setStatus(BookingStatus.CONFIRMED);
        return bookingRepository.save(saved);
    }

    /** The two agreed to pay through PeerWork: the booking carries the amount. */
    private void useAgreedAmount() {
        bookingRepository.delete(booking);
        booking = confirmedBooking(new BigDecimal("80.00"));
    }

    private void heldPayment() {
        paymentRepository.save(new Payment(accepted, new BigDecimal("80.00"), "sim-test", "4242"));
    }

    private Milestone milestone(String title, MilestoneStatus status) {
        Milestone milestone = new Milestone(booking, title, LocalDate.now().plusDays(7));
        milestone.setStatus(status);
        return milestoneRepository.save(milestone);
    }

    private Booking reload() {
        return bookingRepository.findById(booking.getId()).orElseThrow();
    }

    private PaymentStatus paymentStatus() {
        return paymentRepository.findByApplicationId(accepted.getId()).orElseThrow().getStatus();
    }

    private String completeUrl() {
        return "/api/v1/applications/" + accepted.getId() + "/complete";
    }

    private ResultActions complete(User user) throws Exception {
        return mockMvc.perform(post(completeUrl()).header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions project(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project")
                        .header("Authorization", "Bearer " + tokenFor(user)))
                .andExpect(status().isOk());
    }

    private List<Notification> notificationsOf(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId());
    }

    private List<Notification> notificationsOf(User user, String type) {
        return notificationsOf(user).stream().filter(n -> type.equals(n.getType())).toList();
    }

    private static String milestoneJson(String title) {
        return "{\"title\":\"" + title + "\",\"dueDate\":\"" + LocalDate.now().plusDays(14) + "\"}";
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

package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.payment.PaymentRepository;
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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * US-37: a student sees every project with a confirmed booking, as poster or applicant, with the
 * posting title, the other person, the next due date and the status, and opens it from there.
 */
@SpringBootTest
@AutoConfigureMockMvc
class MyProjectsIntegrationTest {

    private static final LocalDate TODAY = LocalDate.now();

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired BookingRepository bookingRepository;
    @Autowired MilestoneRepository milestoneRepository;
    @Autowired PaymentRepository paymentRepository;
    @Autowired JwtService jwtService;

    private User sarah;
    private User john;
    private User alex;

    @BeforeEach
    void setup() {
        clean();
        sarah = student("Sarah Chen", "sarah@dal.ca");
        john = student("John Doe", "john@dal.ca");
        alex = student("Alex Kim", "alex@dal.ca");
    }

    @AfterEach
    void clean() {
        milestoneRepository.deleteAll();
        bookingRepository.deleteAll();
        paymentRepository.deleteAll();
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: list my projects

    @Test
    void listsMyProjectsAsPosterAndAsApplicant() throws Exception {
        Application tutoring = accepted(posting(sarah, "Tutor for CSCI 2110"), john);
        booking(tutoring, BookingStatus.CONFIRMED, TODAY.plusDays(20));
        Application logo = accepted(posting(john, "Design a club logo"), alex);
        booking(logo, BookingStatus.CONFIRMED, TODAY.plusDays(10));

        myProjects(john)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(2)))
                .andExpect(jsonPath("$.data[0].applicationId", is(logo.getId().intValue())))
                .andExpect(jsonPath("$.data[0].postingId", is(logo.getPosting().getId().intValue())))
                .andExpect(jsonPath("$.data[0].postingTitle", is("Design a club logo")))
                .andExpect(jsonPath("$.data[0].viewerRole", is("POSTER")))
                .andExpect(jsonPath("$.data[0].otherPersonName", is("Alex Kim")))
                .andExpect(jsonPath("$.data[0].status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.data[1].postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data[1].viewerRole", is("APPLICANT")))
                .andExpect(jsonPath("$.data[1].otherPersonName", is("Sarah Chen")));
        myProjects(sarah).andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].otherPersonName", is("John Doe")));
    }

    @Test
    void nextDueDateIsTheSoonestOpenMilestone() throws Exception {
        Booking booking = booking(accepted(posting(sarah, "Tutor for CSCI 2110"), john),
                BookingStatus.CONFIRMED, TODAY.plusDays(30));
        milestone(booking, "Week 2 notes", TODAY.plusDays(14), MilestoneStatus.TO_DO);
        milestone(booking, "Week 1 notes", TODAY.plusDays(7), MilestoneStatus.AWAITING_CONFIRMATION);

        myProjects(john).andExpect(jsonPath("$.data[0].nextDueDate", is(TODAY.plusDays(7).toString())));
    }

    @Test
    void nextDueDateIsTheBookingDueDateWithoutMilestones() throws Exception {
        booking(accepted(posting(sarah, "Tutor for CSCI 2110"), john), BookingStatus.CONFIRMED, TODAY.plusDays(30));

        myProjects(sarah).andExpect(jsonPath("$.data[0].nextDueDate", is(TODAY.plusDays(30).toString())));
    }

    @Test
    void completedAndCancelledProjectsAreListedLastWithNothingDue() throws Exception {
        Application done = accepted(posting(sarah, "Proofread an essay"), john);
        booking(done, BookingStatus.COMPLETED, TODAY.plusDays(2));
        Application dropped = accepted(posting(sarah, "Build a website"), alex);
        booking(dropped, BookingStatus.CANCELLED, TODAY.plusDays(1));
        Application live = accepted(posting(sarah, "Tutor for CSCI 2110"), john);
        booking(live, BookingStatus.CONFIRMED, TODAY.plusDays(40));

        myProjects(sarah)
                .andExpect(jsonPath("$.data", hasSize(3)))
                .andExpect(jsonPath("$.data[0].status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.data[1].status", is("COMPLETED")))
                .andExpect(jsonPath("$.data[1].nextDueDate", nullValue()))
                .andExpect(jsonPath("$.data[2].status", is("CANCELLED")))
                .andExpect(jsonPath("$.data[2].nextDueDate", nullValue()));
    }

    @Test
    void aProjectInDisputeIsListedWithTheOpenProjectsAndKeepsItsNextDueDate() throws Exception {
        Application later = accepted(posting(sarah, "Tutor for CSCI 2110"), john);
        booking(later, BookingStatus.CONFIRMED, TODAY.plusDays(40));
        Application disputed = accepted(posting(sarah, "Design a club logo"), alex);
        Booking disputedBooking = booking(disputed, BookingStatus.IN_DISPUTE, TODAY.plusDays(30));
        milestone(disputedBooking, "First draft", TODAY.plusDays(9), MilestoneStatus.TO_DO);
        Application done = accepted(posting(sarah, "Proofread an essay"), john);
        booking(done, BookingStatus.COMPLETED, TODAY.plusDays(2));

        myProjects(sarah)
                .andExpect(jsonPath("$.data", hasSize(3)))
                .andExpect(jsonPath("$.data[0].applicationId", is(disputed.getId().intValue())))
                .andExpect(jsonPath("$.data[0].status", is("IN_DISPUTE")))
                .andExpect(jsonPath("$.data[0].nextDueDate", is(TODAY.plusDays(9).toString())))
                .andExpect(jsonPath("$.data[1].applicationId", is(later.getId().intValue())))
                .andExpect(jsonPath("$.data[2].status", is("COMPLETED")));
        myProjects(alex).andExpect(jsonPath("$.data[0].status", is("IN_DISPUTE")));
    }

    @Test
    void onlyProjectsWithAConfirmedBookingAreListed() throws Exception {
        accepted(posting(sarah, "No booking yet"), john);
        booking(accepted(posting(sarah, "Booking waiting"), john), BookingStatus.PROPOSED, TODAY.plusDays(5));
        booking(accepted(posting(sarah, "Booking declined"), john), BookingStatus.DECLINED, TODAY.plusDays(5));

        myProjects(sarah).andExpect(status().isOk()).andExpect(jsonPath("$.data", hasSize(0)));
        myProjects(john).andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void aProjectIsListedOnceByItsLatestBooking() throws Exception {
        Application tutoring = accepted(posting(sarah, "Tutor for CSCI 2110"), john);
        booking(tutoring, BookingStatus.DECLINED, TODAY.plusDays(5));
        booking(tutoring, BookingStatus.CONFIRMED, TODAY.plusDays(25));

        myProjects(john)
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].nextDueDate", is(TODAY.plusDays(25).toString())));
    }

    @Test
    void othersProjectsAreNotListedAndSignInIsNeeded() throws Exception {
        booking(accepted(posting(sarah, "Tutor for CSCI 2110"), john), BookingStatus.CONFIRMED, TODAY.plusDays(5));

        myProjects(alex).andExpect(status().isOk()).andExpect(jsonPath("$.data", hasSize(0)));
        mockMvc.perform(get("/api/v1/projects")).andExpect(status().isUnauthorized());
    }

    // AC2: opening a listed project shows the agreed scope, the due date and every milestone

    @Test
    void aListedProjectOpensWithItsScopeDueDateAndMilestones() throws Exception {
        Application tutoring = accepted(posting(sarah, "Tutor for CSCI 2110"), john);
        Booking booking = booking(tutoring, BookingStatus.CONFIRMED, TODAY.plusDays(30));
        milestone(booking, "Week 1 notes", TODAY.plusDays(7), MilestoneStatus.AWAITING_CONFIRMATION);
        milestone(booking, "Week 2 notes", TODAY.plusDays(14), MilestoneStatus.TO_DO);

        myProjects(john).andExpect(jsonPath("$.data[0].applicationId", is(tutoring.getId().intValue())));
        mockMvc.perform(get("/api/v1/applications/" + tutoring.getId() + "/project")
                        .header("Authorization", "Bearer " + tokenFor(john)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.booking.scope", is("Weekly tutoring")))
                .andExpect(jsonPath("$.data.booking.dueDate", is(TODAY.plusDays(30).toString())))
                .andExpect(jsonPath("$.data.milestones", hasSize(2)))
                .andExpect(jsonPath("$.data.milestones[0].status", is("AWAITING_CONFIRMATION")))
                .andExpect(jsonPath("$.data.milestones[1].status", is("TO_DO")));
    }

    // Helpers

    private ResultActions myProjects(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/projects").header("Authorization", "Bearer " + tokenFor(user)));
    }

    private Posting posting(User poster, String title) {
        Posting posting = new Posting(
                poster,
                title,
                "Details for " + title + ".",
                "Java",
                "Tutoring",
                "3 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        posting.setStatus(PostingStatus.FILLED);
        return postingRepository.save(posting);
    }

    private Application accepted(Posting posting, User applicant) {
        Application application = new Application(posting, applicant, "I can help.");
        application.setStatus(ApplicationStatus.ACCEPTED);
        return applicationRepository.save(application);
    }

    private Booking booking(Application application, BookingStatus status, LocalDate dueDate) {
        Booking booking = new Booking(application, "Weekly tutoring", dueDate, null);
        booking.setStatus(status);
        return bookingRepository.save(booking);
    }

    private void milestone(Booking booking, String title, LocalDate dueDate, MilestoneStatus status) {
        Milestone milestone = new Milestone(booking, title, dueDate);
        milestone.setStatus(status);
        milestoneRepository.save(milestone);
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

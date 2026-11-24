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

/** US-32: the poster proposes the agreed work; the accepted applicant confirms or declines it. */
@SpringBootTest
@AutoConfigureMockMvc
class BookingIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired BookingRepository bookingRepository;
    @Autowired JwtService jwtService;

    private User poster;
    private User applicant;
    private User declinedApplicant;
    private User outsider;
    private Application accepted;
    private Application declined;

    @BeforeEach
    void setup() {
        clean();
        poster = student("Sarah Chen", "sarah@dal.ca");
        applicant = student("John Doe", "john@dal.ca");
        declinedApplicant = student("Priya Nair", "priya@dal.ca");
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
        declined = new Application(posting, declinedApplicant, "I am interested.");
        declined.setStatus(ApplicationStatus.DECLINED);
        declined = applicationRepository.save(declined);
    }

    @AfterEach
    void clean() {
        bookingRepository.deleteAll();
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: propose a booking

    @Test
    void proposeBooking_notifiesApplicantAndProjectShowsProposed() throws Exception {
        propose(poster, accepted, bookingJson("Weekly tutoring for 4 weeks", in(30), "120.00"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.status", is("PROPOSED")))
                .andExpect(jsonPath("$.data.scope", is("Weekly tutoring for 4 weeks")))
                .andExpect(jsonPath("$.data.dueDate", is(in(30))))
                .andExpect(jsonPath("$.data.amount", is(120.0)));

        List<Notification> forApplicant = notificationsOf(applicant);
        assertEquals(1, forApplicant.size());
        assertEquals("BOOKING_PROPOSED", forApplicant.get(0).getType());
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());

        project(applicant, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.applicationId", is(accepted.getId().intValue())))
                .andExpect(jsonPath("$.data.postingTitle", is("Tutor for CSCI 2110")))
                .andExpect(jsonPath("$.data.posterName", is("Sarah Chen")))
                .andExpect(jsonPath("$.data.applicantName", is("John Doe")))
                .andExpect(jsonPath("$.data.viewerRole", is("APPLICANT")))
                .andExpect(jsonPath("$.data.status", is("BOOKING_PROPOSED")))
                .andExpect(jsonPath("$.data.booking.scope", is("Weekly tutoring for 4 weeks")));
    }

    @Test
    void proposeBooking_withoutAmountIsAllowed() throws Exception {
        propose(poster, accepted, bookingJson("Design a poster", in(10), null))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.amount", nullValue()));
    }

    @Test
    void proposeBooking_requiresScopeAndDueDate() throws Exception {
        propose(poster, accepted, "{\"scope\":\"\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.scope", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.dueDate", notNullValue()));
        assertEquals(0, bookingRepository.count());
    }

    @Test
    void proposeBooking_onlyPoster() throws Exception {
        propose(applicant, accepted, bookingJson("Scope", in(5), null))
                .andExpect(status().isForbidden());
        propose(outsider, accepted, bookingJson("Scope", in(5), null))
                .andExpect(status().isForbidden());
    }

    @Test
    void proposeBooking_applicationNotAccepted() throws Exception {
        propose(poster, declined, bookingJson("Scope", in(5), null))
                .andExpect(status().isBadRequest());
    }

    @Test
    void proposeBooking_whileOneIsPendingConflicts() throws Exception {
        propose(poster, accepted, bookingJson("Scope", in(5), null)).andExpect(status().isCreated());
        propose(poster, accepted, bookingJson("Other scope", in(6), null))
                .andExpect(status().isConflict());
    }

    @Test
    void proposeBooking_whileOneIsConfirmedConflicts() throws Exception {
        long bookingId = proposedBookingId();
        answer(applicant, bookingId, "confirm").andExpect(status().isOk());

        propose(poster, accepted, bookingJson("Other scope", in(6), null))
                .andExpect(status().isConflict());
        project(poster, accepted).andExpect(jsonPath("$.data.status", is("IN_PROGRESS")));
    }

    @Test
    void proposeBooking_scopeTooLongIsAFieldError() throws Exception {
        propose(poster, accepted, bookingJson("x".repeat(5001), in(5), null))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.scope", is("Scope must be 5000 characters or fewer")));
        assertEquals(0, bookingRepository.count());
    }

    // AC2: applicant confirms

    @Test
    void confirmBooking_putsProjectInProgress() throws Exception {
        long bookingId = proposedBookingId();

        answer(applicant, bookingId, "confirm")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("CONFIRMED")));

        project(poster, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.viewerRole", is("POSTER")))
                .andExpect(jsonPath("$.data.status", is("IN_PROGRESS")))
                .andExpect(jsonPath("$.data.booking.status", is("CONFIRMED")));
    }

    @Test
    void confirmBooking_onlyAcceptedApplicant() throws Exception {
        long bookingId = proposedBookingId();
        answer(poster, bookingId, "confirm").andExpect(status().isForbidden());
        answer(outsider, bookingId, "confirm").andExpect(status().isForbidden());
    }

    @Test
    void confirmBooking_twiceConflicts() throws Exception {
        long bookingId = proposedBookingId();
        answer(applicant, bookingId, "confirm").andExpect(status().isOk());
        answer(applicant, bookingId, "confirm").andExpect(status().isConflict());
    }

    @Test
    void confirmBooking_unknownBooking() throws Exception {
        answer(applicant, 999_999L, "confirm").andExpect(status().isNotFound());
    }

    // AC3: applicant declines

    @Test
    void declineBooking_notifiesPosterAndAllowsNewBooking() throws Exception {
        long bookingId = proposedBookingId();

        answer(applicant, bookingId, "decline")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("DECLINED")));

        List<Notification> forPoster = notificationsOf(poster);
        assertEquals(1, forPoster.size());
        assertEquals("BOOKING_DECLINED", forPoster.get(0).getType());
        assertEquals(accepted.getId(), forPoster.get(0).getRelatedId());

        project(poster, accepted)
                .andExpect(jsonPath("$.data.status", is("AWAITING_BOOKING")))
                .andExpect(jsonPath("$.data.booking.status", is("DECLINED")));

        propose(poster, accepted, bookingJson("Revised scope", in(20), null))
                .andExpect(status().isCreated());
    }

    // Who can see the project

    @Test
    void project_outsiderForbidden() throws Exception {
        project(outsider, accepted).andExpect(status().isForbidden());
        project(declinedApplicant, declined).andExpect(status().isForbidden());
    }

    @Test
    void project_anonymous() throws Exception {
        mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void project_unknownApplication() throws Exception {
        mockMvc.perform(get("/api/v1/applications/999999/project")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(status().isNotFound());
    }

    @Test
    void project_withoutBookingAwaitsOne() throws Exception {
        project(poster, accepted)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("AWAITING_BOOKING")))
                .andExpect(jsonPath("$.data.booking", nullValue()));
    }

    private long proposedBookingId() throws Exception {
        String body = propose(poster, accepted, bookingJson("Weekly tutoring", in(14), null))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        notificationRepository.deleteAll();
        return ((Number) JsonPath.read(body, "$.data.id")).longValue();
    }

    private ResultActions propose(User user, Application application, String json) throws Exception {
        return mockMvc.perform(post("/api/v1/applications/" + application.getId() + "/bookings")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    private ResultActions answer(User user, long bookingId, String action) throws Exception {
        return mockMvc.perform(post("/api/v1/bookings/" + bookingId + "/" + action)
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions project(User user, Application application) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + application.getId() + "/project")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private List<Notification> notificationsOf(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId());
    }

    private static String bookingJson(String scope, String dueDate, String amount) {
        return "{\"scope\":\"" + scope + "\",\"dueDate\":\"" + dueDate + "\""
                + (amount == null ? "" : ",\"amount\":" + amount) + "}";
    }

    private static String in(int days) {
        return LocalDate.now().plusDays(days).toString();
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

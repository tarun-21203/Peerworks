package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.is;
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
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** US-34: the accepted applicant marks a milestone done so the poster knows it is ready to check. */
@SpringBootTest
@AutoConfigureMockMvc
class MilestoneDoneIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired BookingRepository bookingRepository;
    @Autowired MilestoneRepository milestoneRepository;
    @Autowired JwtService jwtService;

    private User poster;
    private User applicant;
    private User outsider;
    private Application accepted;
    private Milestone milestone;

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

        Booking booking = new Booking(accepted, "Weekly tutoring for 4 weeks", LocalDate.now().plusDays(30), null);
        booking.setStatus(BookingStatus.CONFIRMED);
        booking = bookingRepository.save(booking);

        milestone = milestoneRepository.save(new Milestone(booking, "Week 1 lesson plan", LocalDate.now().plusDays(7)));
    }

    @AfterEach
    void clean() {
        milestoneRepository.deleteAll();
        bookingRepository.deleteAll();
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: mark as done

    @Test
    void markDone_awaitsConfirmationAndNotifiesThePoster() throws Exception {
        markDone(applicant, milestone.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.id", is(milestone.getId().intValue())))
                .andExpect(jsonPath("$.data.status", is("AWAITING_CONFIRMATION")));

        List<Notification> forPoster = notificationsOf(poster);
        assertEquals(1, forPoster.size());
        assertEquals("MILESTONE_DONE", forPoster.get(0).getType());
        assertEquals(accepted.getId(), forPoster.get(0).getRelatedId());
        assertEquals(0, notificationsOf(applicant).size());

        mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project")
                        .header("Authorization", "Bearer " + tokenFor(poster)))
                .andExpect(jsonPath("$.data.milestones[0].status", is("AWAITING_CONFIRMATION")));
    }

    @Test
    void markDone_twiceConflictsAndNotifiesOnce() throws Exception {
        markDone(applicant, milestone.getId()).andExpect(status().isOk());
        markDone(applicant, milestone.getId()).andExpect(status().isConflict());

        assertEquals(1, notificationsOf(poster).size());
    }

    // AC2: only the accepted applicant

    @Test
    void markDone_byThePosterIsNotAllowed() throws Exception {
        markDone(poster, milestone.getId()).andExpect(status().isForbidden());
        assertEquals(MilestoneStatus.TO_DO, milestoneRepository.findById(milestone.getId()).orElseThrow().getStatus());
    }

    @Test
    void markDone_bySomeoneElseIsNotAllowed() throws Exception {
        markDone(outsider, milestone.getId()).andExpect(status().isForbidden());
        assertEquals(MilestoneStatus.TO_DO, milestoneRepository.findById(milestone.getId()).orElseThrow().getStatus());
        assertEquals(0, notificationsOf(poster).size());
    }

    @Test
    void markDone_anonymous() throws Exception {
        mockMvc.perform(post("/api/v1/milestones/" + milestone.getId() + "/done"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void markDone_unknownMilestone() throws Exception {
        markDone(applicant, 999_999L).andExpect(status().isNotFound());
    }

    private ResultActions markDone(User user, long milestoneId) throws Exception {
        return mockMvc.perform(post("/api/v1/milestones/" + milestoneId + "/done")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private List<Notification> notificationsOf(User user) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(user.getId());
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

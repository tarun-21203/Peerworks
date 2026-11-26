package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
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

/** US-35: the poster confirms a finished milestone or sends it back with a note. */
@SpringBootTest
@AutoConfigureMockMvc
class MilestoneReviewIntegrationTest {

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

        booking = new Booking(accepted, "Weekly tutoring for 4 weeks", LocalDate.now().plusDays(30), null);
        booking.setStatus(BookingStatus.CONFIRMED);
        booking = bookingRepository.save(booking);

        Milestone awaiting = new Milestone(booking, "Week 1 lesson plan", LocalDate.now().plusDays(7));
        awaiting.setStatus(MilestoneStatus.AWAITING_CONFIRMATION);
        milestone = milestoneRepository.save(awaiting);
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

    // AC1: confirm

    @Test
    void confirm_completesTheMilestoneAndTellsTheApplicant() throws Exception {
        confirm(poster, milestone.getId())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.data.status", is("COMPLETE")));

        List<Notification> forApplicant = notificationsOf(applicant);
        assertEquals(1, forApplicant.size());
        assertEquals("MILESTONE_CONFIRMED", forApplicant.get(0).getType());
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());

        project(applicant).andExpect(jsonPath("$.data.milestones[0].status", is("COMPLETE")));
    }

    @Test
    void confirm_aMilestoneThatIsStillToDoConflicts() throws Exception {
        setStatus(MilestoneStatus.TO_DO);
        confirm(poster, milestone.getId()).andExpect(status().isConflict());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void confirm_twiceConflicts() throws Exception {
        confirm(poster, milestone.getId()).andExpect(status().isOk());
        confirm(poster, milestone.getId()).andExpect(status().isConflict());
        assertEquals(1, notificationsOf(applicant).size());
    }

    @Test
    void completeMilestone_cannotBeEditedOrSentBack() throws Exception {
        confirm(poster, milestone.getId()).andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/milestones/" + milestone.getId())
                        .header("Authorization", "Bearer " + tokenFor(poster))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Changed\",\"dueDate\":\"" + LocalDate.now().plusDays(9) + "\"}"))
                .andExpect(status().isConflict());
        sendBack(poster, milestone.getId(), "Redo it").andExpect(status().isConflict());
    }

    // AC2: send back with a note

    @Test
    void sendBack_returnsItToDoAndTheApplicantCanReadTheNote() throws Exception {
        sendBack(poster, milestone.getId(), "  Please add the worked examples.  ")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("TO_DO")))
                .andExpect(jsonPath("$.data.sendBackNote", is("Please add the worked examples.")));

        List<Notification> forApplicant = notificationsOf(applicant);
        assertEquals(1, forApplicant.size());
        assertEquals("MILESTONE_SENT_BACK", forApplicant.get(0).getType());
        assertEquals(accepted.getId(), forApplicant.get(0).getRelatedId());
        assertTrue(forApplicant.get(0).getMessage().contains("Please add the worked examples."));

        project(applicant)
                .andExpect(jsonPath("$.data.milestones[0].status", is("TO_DO")))
                .andExpect(jsonPath("$.data.milestones[0].sendBackNote", is("Please add the worked examples.")));
    }

    @Test
    void sendBack_needsANote() throws Exception {
        sendBack(poster, milestone.getId(), "   ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.note", containsString("required")));
        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
    }

    @Test
    void sendBack_noteMustBeShort() throws Exception {
        sendBack(poster, milestone.getId(), "x".repeat(501))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.note", containsString("500")));
    }

    @Test
    void sendBack_aMilestoneThatIsStillToDoConflicts() throws Exception {
        setStatus(MilestoneStatus.TO_DO);
        sendBack(poster, milestone.getId(), "Redo it").andExpect(status().isConflict());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void markDoneAgain_clearsTheNote() throws Exception {
        sendBack(poster, milestone.getId(), "Redo it").andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/milestones/" + milestone.getId() + "/done")
                        .header("Authorization", "Bearer " + tokenFor(applicant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status", is("AWAITING_CONFIRMATION")))
                .andExpect(jsonPath("$.data.sendBackNote", nullValue()));
    }

    // A closed project (cancelled in US-38, completed in US-36) keeps its milestones as they were.

    @Test
    void confirm_onACancelledProjectConflictsAndChangesNothing() throws Exception {
        closeProject(BookingStatus.CANCELLED);

        confirm(poster, milestone.getId()).andExpect(status().isConflict());

        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void sendBack_onACancelledProjectConflictsAndChangesNothing() throws Exception {
        closeProject(BookingStatus.CANCELLED);

        sendBack(poster, milestone.getId(), "Redo it").andExpect(status().isConflict());

        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void confirmOrSendBack_onACompletedProjectConflicts() throws Exception {
        closeProject(BookingStatus.COMPLETED);

        confirm(poster, milestone.getId()).andExpect(status().isConflict());
        sendBack(poster, milestone.getId(), "Redo it").andExpect(status().isConflict());

        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
    }

    // AC3: only the poster

    @Test
    void theApplicantCannotConfirmOrSendBack() throws Exception {
        confirm(applicant, milestone.getId()).andExpect(status().isForbidden());
        sendBack(applicant, milestone.getId(), "Looks fine").andExpect(status().isForbidden());
        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
    }

    @Test
    void someoneElseCannotConfirmOrSendBack() throws Exception {
        confirm(outsider, milestone.getId()).andExpect(status().isForbidden());
        sendBack(outsider, milestone.getId(), "Nope").andExpect(status().isForbidden());
        assertEquals(MilestoneStatus.AWAITING_CONFIRMATION, currentStatus());
        assertEquals(0, notificationsOf(applicant).size());
    }

    @Test
    void anonymousIsRejected() throws Exception {
        mockMvc.perform(post("/api/v1/milestones/" + milestone.getId() + "/confirm"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void unknownMilestone() throws Exception {
        confirm(poster, 999_999L).andExpect(status().isNotFound());
        sendBack(poster, 999_999L, "Redo it").andExpect(status().isNotFound());
    }

    private ResultActions confirm(User user, long milestoneId) throws Exception {
        return mockMvc.perform(post("/api/v1/milestones/" + milestoneId + "/confirm")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions sendBack(User user, long milestoneId, String note) throws Exception {
        String body = "{\"note\":\"" + note + "\"}";
        return mockMvc.perform(post("/api/v1/milestones/" + milestoneId + "/send-back")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private ResultActions project(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project")
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private void setStatus(MilestoneStatus status) {
        Milestone m = milestoneRepository.findById(milestone.getId()).orElseThrow();
        m.setStatus(status);
        milestoneRepository.save(m);
    }

    private void closeProject(BookingStatus status) {
        Booking b = bookingRepository.findById(booking.getId()).orElseThrow();
        b.setStatus(status);
        bookingRepository.save(b);
    }

    private MilestoneStatus currentStatus() {
        return milestoneRepository.findById(milestone.getId()).orElseThrow().getStatus();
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

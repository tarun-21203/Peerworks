package ca.dal.peerwork.project;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** US-33: once the booking is confirmed, the poster and the applicant break the work into milestones. */
@SpringBootTest
@AutoConfigureMockMvc
class MilestoneIntegrationTest {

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

    // AC1: add a milestone

    @Test
    void addMilestone_eitherPartyAndBothSeeItAsToDo() throws Exception {
        add(poster, milestoneJson("Week 2 practice problems", in(14)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.title", is("Week 2 practice problems")))
                .andExpect(jsonPath("$.data.dueDate", is(in(14))))
                .andExpect(jsonPath("$.data.status", is("TO_DO")));
        add(applicant, milestoneJson("Week 1 lesson plan", in(7)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status", is("TO_DO")));

        for (User viewer : new User[] {poster, applicant}) {
            project(viewer)
                    .andExpect(jsonPath("$.data.milestones", hasSize(2)))
                    .andExpect(jsonPath("$.data.milestones[0].title", is("Week 1 lesson plan")))
                    .andExpect(jsonPath("$.data.milestones[1].title", is("Week 2 practice problems")))
                    .andExpect(jsonPath("$.data.milestones[1].status", is("TO_DO")));
        }
    }

    @Test
    void project_withoutMilestonesListsNone() throws Exception {
        project(poster).andExpect(jsonPath("$.data.milestones", hasSize(0)));
    }

    // AC2: required details

    @Test
    void addMilestone_requiresTitleAndDueDate() throws Exception {
        add(poster, "{\"title\":\"  \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.dueDate", notNullValue()));
        assertEquals(0, milestoneRepository.count());
    }

    // Like a booking, a milestone cannot be due in the past; today is fine.
    @Test
    void addMilestone_dueInThePastIsRejected() throws Exception {
        add(poster, milestoneJson("Week 1 lesson plan", in(-1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.dueDate", notNullValue()));
        assertEquals(0, milestoneRepository.count());

        add(poster, milestoneJson("Week 1 lesson plan", in(0))).andExpect(status().isCreated());
    }

    @Test
    void addMilestone_beforeBookingIsConfirmed() throws Exception {
        booking.setStatus(BookingStatus.PROPOSED);
        bookingRepository.save(booking);

        add(poster, milestoneJson("Week 1 lesson plan", in(7))).andExpect(status().isBadRequest());
        assertEquals(0, milestoneRepository.count());
    }

    @Test
    void addMilestone_outsiderForbidden() throws Exception {
        add(outsider, milestoneJson("Week 1 lesson plan", in(7))).andExpect(status().isForbidden());
    }

    // AC3: change before it is done

    @Test
    void editMilestone_byTheOtherPartyShowsOnTheProject() throws Exception {
        long id = addedMilestoneId(poster);

        edit(applicant, id, milestoneJson("Week 1 notes", in(8)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.title", is("Week 1 notes")))
                .andExpect(jsonPath("$.data.dueDate", is(in(8))));

        project(poster).andExpect(jsonPath("$.data.milestones[0].title", is("Week 1 notes")));
    }

    @Test
    void editMilestone_requiresTitleAndDueDate() throws Exception {
        long id = addedMilestoneId(poster);
        edit(poster, id, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.title", notNullValue()))
                .andExpect(jsonPath("$.fieldErrors.dueDate", notNullValue()));
    }

    @Test
    void editMilestone_dueInThePastIsRejected() throws Exception {
        long id = addedMilestoneId(poster);
        edit(poster, id, milestoneJson("Week 1 notes", in(-1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.dueDate", notNullValue()));

        project(poster).andExpect(jsonPath("$.data.milestones[0].dueDate", is(in(7))));
    }

    @Test
    void removeMilestone_takesItOffTheProject() throws Exception {
        long id = addedMilestoneId(applicant);

        remove(poster, id).andExpect(status().isOk());

        project(applicant).andExpect(jsonPath("$.data.milestones", hasSize(0)));
    }

    @Test
    void editOrRemove_aMilestoneThatIsNoLongerToDoConflicts() throws Exception {
        long id = addedMilestoneId(poster);
        Milestone milestone = milestoneRepository.findById(id).orElseThrow();
        milestone.setStatus(MilestoneStatus.AWAITING_CONFIRMATION);
        milestoneRepository.save(milestone);

        edit(poster, id, milestoneJson("Changed", in(9))).andExpect(status().isConflict());
        remove(poster, id).andExpect(status().isConflict());
        assertEquals(1, milestoneRepository.count());
    }

    @Test
    void editOrRemove_outsiderForbidden() throws Exception {
        long id = addedMilestoneId(poster);
        edit(outsider, id, milestoneJson("Changed", in(9))).andExpect(status().isForbidden());
        remove(outsider, id).andExpect(status().isForbidden());
    }

    @Test
    void editOrRemove_unknownMilestone() throws Exception {
        edit(poster, 999_999L, milestoneJson("Changed", in(9))).andExpect(status().isNotFound());
        remove(poster, 999_999L).andExpect(status().isNotFound());
    }

    private long addedMilestoneId(User user) throws Exception {
        String body = add(user, milestoneJson("Week 1 lesson plan", in(7)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(body, "$.data.id")).longValue();
    }

    private ResultActions add(User user, String json) throws Exception {
        return mockMvc.perform(post("/api/v1/applications/" + accepted.getId() + "/milestones")
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    private ResultActions edit(User user, long id, String json) throws Exception {
        return mockMvc.perform(put("/api/v1/milestones/" + id)
                .header("Authorization", "Bearer " + tokenFor(user))
                .contentType(MediaType.APPLICATION_JSON)
                .content(json));
    }

    private ResultActions remove(User user, long id) throws Exception {
        return mockMvc.perform(delete("/api/v1/milestones/" + id)
                .header("Authorization", "Bearer " + tokenFor(user)));
    }

    private ResultActions project(User user) throws Exception {
        return mockMvc.perform(get("/api/v1/applications/" + accepted.getId() + "/project")
                        .header("Authorization", "Bearer " + tokenFor(user)))
                .andExpect(status().isOk());
    }

    private static String milestoneJson(String title, String dueDate) {
        return "{\"title\":\"" + title + "\",\"dueDate\":\"" + dueDate + "\"}";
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

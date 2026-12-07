package ca.dal.peerwork.notification;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.service.NotificationService;
import ca.dal.peerwork.service.PostingMatchNotifier;
import ca.dal.peerwork.tag.Interest;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.Skill;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterest;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.tag.UserSkill;
import ca.dal.peerwork.tag.UserSkillRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** US-21 "Notified of Matching Postings": one test per acceptance criterion, plus the matching rules. */
@SpringBootTest
@AutoConfigureMockMvc
class MatchingPostingNotificationIntegrationTest {

    /** AC2: the agreed window; the app re-checks the unread count this often. */
    private static final Duration DELIVERY_WINDOW = Duration.ofSeconds(30);

    private static final String TITLE = "Website Development Help";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired UserSkillRepository userSkillRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired JwtService jwtService;

    @MockBean JavaMailSender mailSender;
    @SpyBean NotificationService notificationService;

    private User poster;
    private User softwareStudent;
    private User designStudent;
    private Interest tutoring;

    @BeforeEach
    void setup() {
        clean();
        Interest software = interestRepository.save(new Interest("Software"));
        Interest design = interestRepository.save(new Interest("Design"));
        tutoring = interestRepository.save(new Interest("Tutoring"));

        // The poster likes Software too, so AC3 shows they are skipped for their own posting.
        poster = student("Sarah Chen", "sarah@dal.ca", software);
        softwareStudent = student("Priya Nair", "priya@dal.ca", software);
        designStudent = student("Daniel Okafor", "daniel@dal.ca", design);
    }

    // Other test classes share this H2 database, so leave it empty.
    @AfterEach
    void clean() {
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userInterestRepository.deleteAll();
        interestRepository.deleteAll();
        userSkillRepository.deleteAll();
        skillRepository.deleteAll();
        profileRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    // AC1: a new Software posting goes live -> the student interested in Software is notified.
    @Test
    void newPostingMatchingMyInterests_notifiesMe() throws Exception {
        long postingId = publish("Software");

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(softwareStudent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type", is("POSTING_MATCH")))
                .andExpect(jsonPath("$.data[0].message",
                        is("New Software posting matches your profile: \"" + TITLE + "\"")))
                .andExpect(jsonPath("$.data[0].relatedId").value(postingId))
                .andExpect(jsonPath("$.data[0].isRead", is(false)));

        mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", bearer(softwareStudent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount", is(1)));
    }

    // AC1: the skill needed is one of my interests (e.g. a custom tag like DBMS) -> I am notified.
    @Test
    void newPostingWhoseSkillIsOneOfMyInterests_notifiesMe() throws Exception {
        User dbmsStudent = student("Meera Joshi", "meera@dal.ca", interestRepository.save(new Interest("DBMS")));

        long postingId = publish("Research", "dbms");

        List<Notification> received = notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(dbmsStudent.getId());
        assertEquals(1, received.size());
        assertEquals(postingId, received.get(0).getRelatedId());
    }

    // AC1: the posting matches one of my skills -> I am notified.
    @Test
    void newPostingMatchingMySkills_notifiesMe() throws Exception {
        User reactStudent = student("Liam Fraser", "liam@dal.ca", tutoring);
        userSkillRepository.save(new UserSkill(reactStudent.getId(), skillRepository.save(new Skill("React"))));

        publish("Software", "React");

        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(reactStudent.getId()).size());
    }

    // AC2: the notification already exists when the publish request returns, inside the window.
    @Test
    void matchNotification_arrivesWithinTheDeliveryWindow() throws Exception {
        long postingId = publish("Software");

        Posting posting = postingRepository.findById(postingId).orElseThrow();
        List<Notification> received =
                notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(softwareStudent.getId());
        assertEquals(1, received.size());
        Duration delay = Duration.between(posting.getCreatedAt(), received.get(0).getCreatedAt()).abs();
        assertTrue(delay.compareTo(DELIVERY_WINDOW) <= 0, "notified " + delay + " after going live");
    }

    // AC3: a posting matching neither my interests nor my skills does not notify me.
    @Test
    void newPostingOutsideMyInterests_doesNotNotifyMe() throws Exception {
        publish("Software");

        mockMvc.perform(get("/api/v1/notifications/unread-count").header("Authorization", bearer(designStudent)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount", is(0)));
        assertEquals(1, notificationRepository.count());
    }

    // AC3: my own posting does not notify me, even though it matches my interests.
    @Test
    void myOwnMatchingPosting_doesNotNotifyMe() throws Exception {
        publish("Software");

        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
    }

    // Matching uses the shared tag list (US-05 AC3) and ignores letter case.
    @Test
    void interestMatch_ignoresLetterCase() throws Exception {
        publish("software");

        assertEquals(1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(softwareStudent.getId()).size());
    }

    // Notifying runs on its own: when it fails, the posting is still published.
    @Test
    void failingToNotify_stillPublishesThePosting() throws Exception {
        doThrow(new IllegalStateException("notifications are down"))
                .when(notificationService)
                .createNotification(any(), eq(PostingMatchNotifier.POSTING_MATCH), anyString(), anyLong());

        long postingId = publish("Software");

        assertTrue(postingRepository.existsById(postingId));
        assertEquals(0, notificationRepository.count());
    }

    // Only a new posting notifies: editing it afterwards (US-10) does not notify a second time.
    @Test
    void editingAPublishedPosting_doesNotNotifyAgain() throws Exception {
        long postingId = publish("Software");

        mockMvc.perform(put("/api/v1/postings/" + postingId)
                        .header("Authorization", bearer(poster))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request("Software", "React", TITLE + " (2 spots)"))))
                .andExpect(status().isOk());

        assertEquals(1, notificationRepository.count());
    }

    /** The poster publishes a React posting in this domain; returns the new posting's id. */
    private long publish(String domain) throws Exception {
        return publish(domain, "React");
    }

    private long publish(String domain, String skillNeeded) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/postings")
                        .header("Authorization", bearer(poster))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request(domain, skillNeeded, TITLE))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).at("/data/id").asLong();
    }

    /** A verified student with an active profile: a department and one interest tag. */
    private User student(String name, String email, Interest interest) {
        User user = new User(name, email, "hash", Role.STUDENT);
        user.setEmailVerified(true);
        user = userRepository.save(user);
        profileRepository.save(new Profile(user, "Computer Science", null));
        userInterestRepository.save(new UserInterest(user.getId(), interest));
        return user;
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user).token();
    }

    private CreatePostingRequest request(String domain, String skillNeeded, String title) {
        return new CreatePostingRequest(
                title,
                "Turn the club's Figma designs into React components.",
                skillNeeded,
                domain,
                "10 hours/week",
                "PART_TIME",
                new BigDecimal("20.00"));
    }
}

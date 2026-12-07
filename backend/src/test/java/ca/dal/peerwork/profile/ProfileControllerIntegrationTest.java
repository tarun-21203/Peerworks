package ca.dal.peerwork.profile;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.tag.Interest;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.Skill;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.tag.UserSkillRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** End-to-end profile flows against H2, covering US-04, US-05 and US-06. */
@SpringBootTest
@AutoConfigureMockMvc
class ProfileControllerIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JwtService jwtService;
    @Autowired UserRepository userRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired UserSkillRepository userSkillRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;

    @MockBean JavaMailSender mailSender; // never send real email in tests

    private String token;
    private Long software;
    private Long design;
    private Long react;

    @BeforeEach
    void setUp() {
        clean();
        User user = new User("Alex Carter", "alex.carter@dal.ca", "hash", Role.STUDENT);
        user.setEmailVerified(true);
        token = jwtService.generateToken(userRepository.save(user)).token();
        software = interestRepository.save(new Interest("Software")).getId();
        design = interestRepository.save(new Interest("Design")).getId();
        react = skillRepository.save(new Skill("React")).getId();
    }

    // Other test classes share this H2 database, so leave it empty.
    @AfterEach
    void clean() {
        userInterestRepository.deleteAll();
        userSkillRepository.deleteAll();
        profileRepository.deleteAll();
        interestRepository.deleteAll();
        skillRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    private ResultActions send(MockHttpServletRequestBuilder request, Object body) throws Exception {
        return mockMvc.perform(
                request.header("Authorization", "Bearer " + token)
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)));
    }

    private Map<String, Object> profile(String name, String department, List<Long> interestIds) {
        return Map.of(
                "name", name,
                "department", department,
                "bio", "Third-year CS student.",
                "interestIds", interestIds,
                "skillIds", List.of(react));
    }

    @Test
    void tags_listsSharedInterestAndSkillOptions() throws Exception {
        // US-05 AC1/AC3: one shared list to pick from.
        mockMvc.perform(get("/api/v1/tags").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.interests", hasSize(2)))
                .andExpect(jsonPath("$.interests[0].name").value("Design"))
                .andExpect(jsonPath("$.skills[0].name").value("React"));
    }

    @Test
    void create_withRequiredFields_isActive() throws Exception {
        // US-04 AC1 + US-05 AC1: profile saved with tags and active.
        send(post("/api/v1/profile"), profile("Alex Carter", "Computer Science", List.of(software)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.department").value("Computer Science"))
                .andExpect(jsonPath("$.interests[0].name").value("Software"))
                .andExpect(jsonPath("$.skills[0].name").value("React"))
                .andExpect(jsonPath("$.active").value(true));

        send(get("/api/v1/profile/me"), Map.of()).andExpect(status().isOk());
    }

    @Test
    void currentUser_reportsProfileCompleteOnceCreated() throws Exception {
        // US-04 AC3: the signed-in user carries the active-profile flag.
        send(get("/api/v1/auth/me"), Map.of()).andExpect(jsonPath("$.profileComplete").value(false));

        send(post("/api/v1/profile"), profile("Alex Carter", "Computer Science", List.of(software)))
                .andExpect(status().isCreated());

        send(get("/api/v1/auth/me"), Map.of()).andExpect(jsonPath("$.profileComplete").value(true));
    }

    @Test
    void create_missingFields_identifiesEachAndSavesNothing() throws Exception {
        // US-04 AC2 + US-05 AC2: every missing item is named; nothing is saved.
        send(post("/api/v1/profile"), profile("", "", List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Name is required")))
                .andExpect(jsonPath("$.message", containsString("Department is required")))
                .andExpect(jsonPath("$.message", containsString("Choose at least one interest tag")));

        send(get("/api/v1/profile/me"), Map.of()).andExpect(status().isNotFound());
    }

    @Test
    void create_twice_isRejected() throws Exception {
        send(post("/api/v1/profile"), profile("Alex", "CS", List.of(software)))
                .andExpect(status().isCreated());
        send(post("/api/v1/profile"), profile("Alex", "CS", List.of(software)))
                .andExpect(status().isConflict());
    }

    @Test
    void create_withUnknownTag_isRejected() throws Exception {
        send(post("/api/v1/profile"), profile("Alex", "CS", List.of(999L)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void update_savesNewDetailsAndTags() throws Exception {
        // US-06 AC1/AC3: changes saved; the new tags replace the old ones.
        send(post("/api/v1/profile"), profile("Alex", "CS", List.of(software)))
                .andExpect(status().isCreated());

        send(put("/api/v1/profile/me"), profile("Alex C.", "Design", List.of(design)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Alex C."))
                .andExpect(jsonPath("$.department").value("Design"))
                .andExpect(jsonPath("$.interests", hasSize(1)))
                .andExpect(jsonPath("$.interests[0].name").value("Design"));
    }

    @Test
    void update_removingRequiredFields_isRejectedAndUnchanged() throws Exception {
        // US-06 AC2: required rules still apply on edit.
        send(post("/api/v1/profile"), profile("Alex", "CS", List.of(software)))
                .andExpect(status().isCreated());

        send(put("/api/v1/profile/me"), profile("", "", List.of()))
                .andExpect(status().isBadRequest());

        send(get("/api/v1/profile/me"), Map.of())
                .andExpect(jsonPath("$.name").value("Alex"))
                .andExpect(jsonPath("$.interests[0].name").value("Software"));
    }

    @Test
    void profile_requiresLogin() throws Exception {
        mockMvc.perform(get("/api/v1/profile/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void customInterest_isAddedToSharedList() throws Exception {
        // US-05 AC3: a custom tag joins the same list everyone picks from.
        send(post("/api/v1/tags/interests"), Map.of("name", "  Machine   Learning "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Machine Learning"));

        send(get("/api/v1/tags"), Map.of())
                .andExpect(jsonPath("$.interests", hasSize(3)))
                .andExpect(jsonPath("$.interests[1].name").value("Machine Learning"));
    }

    @Test
    void customTag_existingNameInAnyCase_isReused() throws Exception {
        send(post("/api/v1/tags/skills"), Map.of("name", "react"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(react.intValue()))
                .andExpect(jsonPath("$.name").value("React"));
        send(get("/api/v1/tags"), Map.of()).andExpect(jsonPath("$.skills", hasSize(1)));
    }

    @Test
    void customTag_invalidName_isRejected() throws Exception {
        send(post("/api/v1/tags/interests"), Map.of("name", "   ")).andExpect(status().isBadRequest());
        send(post("/api/v1/tags/interests"), Map.of("name", "x".repeat(51)))
                .andExpect(status().isBadRequest());
        send(post("/api/v1/tags/skills"), Map.of("name", "<script>"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("can only use letters")));
    }

    @Test
    void customSkill_canBeSavedOnProfile() throws Exception {
        String body =
                send(post("/api/v1/tags/skills"), Map.of("name", "C++"))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        long cpp = objectMapper.readTree(body).get("id").asLong();

        send(post("/api/v1/profile"),
                        Map.of(
                                "name", "Alex",
                                "department", "CS",
                                "interestIds", List.of(software),
                                "skillIds", List.of(react, cpp)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.skills[0].name").value("C++"))
                .andExpect(jsonPath("$.skills[1].name").value("React"));
    }

    // The profile columns hold 255 characters; the message names the limit instead of a generic one.
    @Test
    void create_withNameOrDepartmentLongerThanTheColumn_isRejected() throws Exception {
        send(post("/api/v1/profile"), profile("x".repeat(256), "y".repeat(256), List.of(software)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").value("Name must be 255 characters or fewer"))
                .andExpect(jsonPath("$.fieldErrors.department").value("Department must be 255 characters or fewer"));

        send(get("/api/v1/profile/me"), Map.of()).andExpect(status().isNotFound());
    }
}

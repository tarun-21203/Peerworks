package ca.dal.peerwork.admin;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.review.Review;
import ca.dal.peerwork.review.ReviewRepository;
import ca.dal.peerwork.security.JwtService;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.tag.UserSkillRepository;
import ca.dal.peerwork.user.PasswordResetTokenRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.VerificationTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

/** US-47: administrator moderation of posts and reviews. */
@SpringBootTest
@AutoConfigureMockMvc
class AdminContentModerationIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired VerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired NotificationRepository notificationRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired PostingRepository postingRepository;
    @Autowired ProfileRepository profileRepository;
    @Autowired UserInterestRepository userInterestRepository;
    @Autowired UserSkillRepository userSkillRepository;
    @Autowired InterestRepository interestRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired PaymentRepository paymentRepository;
    @Autowired PayoutRepository payoutRepository;
    @Autowired ReviewRepository reviewRepository;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    @BeforeEach
    void clean() {
        reviewRepository.deleteAll();
        payoutRepository.deleteAll();
        paymentRepository.deleteAll();
        notificationRepository.deleteAll();
        applicationRepository.deleteAll();
        postingRepository.deleteAll();
        userInterestRepository.deleteAll();
        userSkillRepository.deleteAll();
        profileRepository.deleteAll();
        interestRepository.deleteAll();
        skillRepository.deleteAll();
        verificationTokenRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRepository.deleteAll();
    }

    private User saveUser(String email, Role role) {
        User user = new User("Test " + role, email, passwordEncoder.encode("Str0ng!Pass1"), role);
        user.setEmailVerified(true);
        return userRepository.save(user);
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateToken(user).token();
    }

    private Posting savePosting(User poster, String title) {
        return postingRepository.save(
                new Posting(
                        poster,
                        title,
                        "Description for " + title,
                        "Tutoring",
                        "Computer Science",
                        "5 hrs/week",
                        CommitmentType.PART_TIME,
                        new BigDecimal("20.00")));
    }

    private Review saveReview(User reviewer, User reviewee, int rating) {
        Posting posting = savePosting(reviewee, "Project posting");
        Application application = applicationRepository.save(
                new Application(posting, reviewer, "Project application"));
        application.setStatus(ApplicationStatus.ACCEPTED);
        return reviewRepository.saveAndFlush(new Review(application, reviewer, reviewee, rating, "Feedback"));
    }

    private void removePosting(User actor, Long postingId, String reason) throws Exception {
        mockMvc.perform(post("/api/v1/admin/postings/" + postingId + "/remove")
                        .header("Authorization", bearer(actor))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", reason))));
    }

    @Test
    void removingPostHidesItFromStudentsAndNotifiesPosterWithReason() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, "Inappropriate posting");

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"  Breaks community rules  \"}"))
                .andExpect(status().isOk());

        Posting removed = postingRepository.findById(posting.getId()).orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(PostingStatus.REMOVED, removed.getStatus());
        org.junit.jupiter.api.Assertions.assertEquals("Breaks community rules", removed.getRemovalReason());

        mockMvc.perform(get("/api/v1/postings")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/postings/my")
                        .header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(0)));
        mockMvc.perform(get("/api/v1/postings/" + posting.getId())
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("REMOVED"));
        mockMvc.perform(get("/api/v1/admin/postings").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("REMOVED"));
        mockMvc.perform(get("/api/v1/notifications").header("Authorization", bearer(poster)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].type").value("POST_REMOVED"))
                .andExpect(jsonPath("$.data[0].message").value(
                        "Your post was removed by an administrator. Reason: Breaks community rules"))
                .andExpect(jsonPath("$.data[0].relatedId").value(posting.getId()));
    }

    @Test
    void removingTheSamePostAgainDoesNotSendDuplicateNotification() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, "Repeated removal");

        removePosting(admin, posting.getId(), "First reason");
        removePosting(admin, posting.getId(), "Second reason");

        org.junit.jupiter.api.Assertions.assertEquals(
                1, notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(poster.getId()).size());
        org.junit.jupiter.api.Assertions.assertEquals(
                "First reason", postingRepository.findById(posting.getId()).orElseThrow().getRemovalReason());
    }

    @Test
    void postRemovalRequiresAReasonOfAtMost500Characters() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User poster = saveUser("poster@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, "Needs a reason");

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"   \"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "x".repeat(501)))))
                .andExpect(status().isBadRequest());
        org.junit.jupiter.api.Assertions.assertEquals(
                PostingStatus.OPEN, postingRepository.findById(posting.getId()).orElseThrow().getStatus());

        Posting maximumLengthReason = savePosting(poster, "Maximum length reason");
        String reason = "x".repeat(500);
        mockMvc.perform(post("/api/v1/admin/postings/" + maximumLengthReason.getId() + "/remove")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", reason))))
                .andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(
                reason,
                postingRepository.findById(maximumLengthReason.getId()).orElseThrow().getRemovalReason());
    }

    @Test
    void removingReviewRemovesItFromReviewListAndRatingAverage() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User reviewee = saveUser("reviewee@dal.ca", Role.STUDENT);
        User firstReviewer = saveUser("first@dal.ca", Role.STUDENT);
        User secondReviewer = saveUser("second@dal.ca", Role.STUDENT);
        Review removed = saveReview(firstReviewer, reviewee, 5);
        saveReview(secondReviewer, reviewee, 3);

        mockMvc.perform(get("/api/v1/admin/reviews").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));

        mockMvc.perform(delete("/api/v1/admin/reviews/" + removed.getId())
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk());

        org.junit.jupiter.api.Assertions.assertNotNull(
                reviewRepository.findById(removed.getId()).orElseThrow().getRemovedAt());
        mockMvc.perform(get("/api/v1/reviews/users/" + reviewee.getId())
                        .header("Authorization", bearer(firstReviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(3.0))
                .andExpect(jsonPath("$.data.reviewCount").value(1))
                .andExpect(jsonPath("$.data.reviews", hasSize(1)))
                .andExpect(jsonPath("$.data.reviews[0].rating").value(3));
        mockMvc.perform(get("/api/v1/admin/reviews").header("Authorization", bearer(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void onlyAdministratorsCanListOrRemovePostsAndReviews() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);
        User student = saveUser("student@dal.ca", Role.STUDENT);
        User reviewee = saveUser("reviewee@dal.ca", Role.STUDENT);
        Posting posting = savePosting(reviewee, "Restricted post");
        Review review = saveReview(student, reviewee, 4);

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .header("Authorization", bearer(student))
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"Testing\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/reviews").header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/admin/reviews/" + review.getId())
                        .header("Authorization", bearer(student)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"Testing\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/admin/reviews/" + review.getId()))
                .andExpect(status().isUnauthorized());

        org.junit.jupiter.api.Assertions.assertEquals(
                PostingStatus.OPEN, postingRepository.findById(posting.getId()).orElseThrow().getStatus());
        org.junit.jupiter.api.Assertions.assertEquals(1, reviewRepository.findActiveForModeration().size());
    }

    @Test
    void postOwnersAndReviewAuthorsCannotRemoveContentAndAnonymousRequestsAreRejected() throws Exception {
        User poster = saveUser("owner@dal.ca", Role.STUDENT);
        User reviewer = saveUser("reviewer@dal.ca", Role.STUDENT);
        Posting posting = savePosting(poster, "Owner's post");
        Review review = saveReview(reviewer, poster, 4);

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .header("Authorization", bearer(poster))
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"I changed my mind\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/v1/admin/reviews/" + review.getId())
                        .header("Authorization", bearer(reviewer)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/admin/postings/" + posting.getId() + "/remove")
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"Unauthorized\"}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/admin/reviews/" + review.getId()))
                .andExpect(status().isUnauthorized());

        org.junit.jupiter.api.Assertions.assertEquals(
                PostingStatus.OPEN, postingRepository.findById(posting.getId()).orElseThrow().getStatus());
        org.junit.jupiter.api.Assertions.assertNull(
                reviewRepository.findById(review.getId()).orElseThrow().getRemovedAt());
        org.junit.jupiter.api.Assertions.assertTrue(
                notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(poster.getId()).isEmpty());
        mockMvc.perform(get("/api/v1/reviews/users/" + poster.getId())
                        .header("Authorization", bearer(reviewer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.averageRating").value(4.0))
                .andExpect(jsonPath("$.data.reviewCount").value(1));
    }

    @Test
    void moderationReturnsNotFoundForMissingContent() throws Exception {
        User admin = saveUser("admin@dal.ca", Role.ADMIN);

        mockMvc.perform(post("/api/v1/admin/postings/987654/remove")
                        .header("Authorization", bearer(admin))
                        .contentType(APPLICATION_JSON)
                        .content("{\"reason\":\"Not available\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/admin/reviews/987654")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isNotFound());
    }
}

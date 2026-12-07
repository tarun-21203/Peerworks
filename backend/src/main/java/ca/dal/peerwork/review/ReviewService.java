package ca.dal.peerwork.review;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.DuplicateReviewException;
import ca.dal.peerwork.exception.DomainExceptions.ProjectNotCompletedException;
import ca.dal.peerwork.exception.DomainExceptions.ReviewNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ReviewNotAllowedException;
import ca.dal.peerwork.exception.DomainExceptions.UserNotFoundException;
import ca.dal.peerwork.review.dto.ApplicationReviewStatusDto;
import ca.dal.peerwork.review.dto.CreateReviewRequest;
import ca.dal.peerwork.review.dto.ReviewDto;
import ca.dal.peerwork.review.dto.ReviewSummaryDto;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ReviewService {

    private final ApplicationRepository applicationRepository;
    private final ReviewRepository reviewRepository;
    private final UserRepository userRepository;

    public ReviewService(
            ApplicationRepository applicationRepository,
            ReviewRepository reviewRepository,
            UserRepository userRepository) {
        this.applicationRepository = applicationRepository;
        this.reviewRepository = reviewRepository;
        this.userRepository = userRepository;
    }

    public ReviewDto createReview(Long reviewerId, Long applicationId, CreateReviewRequest request) {
        // lock application while checking eligibility and duplicate reviews
        Application application = lockedApplication(applicationId);
        ReviewParticipants participants = resolveReviewParticipants(application, reviewerId);
        validateReviewEligibility(application);
        if (reviewRepository.existsByApplicationIdAndReviewerId(applicationId, reviewerId)) {
            throw new DuplicateReviewException();
        }

        Review review = newReview(application, participants, request);
        return toDto(reviewRepository.saveAndFlush(review));
    }

    @Transactional(readOnly = true)
    public ApplicationReviewStatusDto applicationReviewStatus(Long userId, Long applicationId) {
        Application application = findApplication(applicationId);
        if (!isParticipant(application, userId)) {
            throw new ReviewNotAllowedException();
        }

        boolean completed = isReviewEligible(application);
        boolean hasReviewed = completed
                && reviewRepository.existsByApplicationIdAndReviewerId(applicationId, userId);
        return new ApplicationReviewStatusDto(
                applicationId, application.getCompletedAt(), completed && !hasReviewed, hasReviewed);
    }

    private Application lockedApplication(Long applicationId) {
        Optional<Application> found = applicationRepository.findByIdForUpdate(applicationId);
        return found.orElseThrow(() -> new ApplicationNotFoundException(applicationId));
    }

    private Application findApplication(Long applicationId) {
        return applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
    }

    /** Only the poster and the applicant of an application take part in its reviews. */
    private static boolean isParticipant(Application application, Long userId) {
        Long posterId = application.getPosting().getPoster().getId();
        Long applicantId = application.getApplicant().getId();
        return posterId.equals(userId) || applicantId.equals(userId);
    }

    private static Review newReview(
            Application application, ReviewParticipants participants, CreateReviewRequest request) {
        User reviewer = participants.reviewer();
        User reviewee = participants.reviewee();
        return new Review(application, reviewer, reviewee, request.rating(), request.comment());
    }

    private ReviewParticipants resolveReviewParticipants(Application application, Long reviewerId) {
        User poster = application.getPosting().getPoster();
        User applicant = application.getApplicant();
        if (applicant.getId().equals(reviewerId)) {
            return new ReviewParticipants(applicant, poster);
        }
        if (poster.getId().equals(reviewerId)) {
            return new ReviewParticipants(poster, applicant);
        }
        throw new ReviewNotAllowedException();
    }

    private void validateReviewEligibility(Application application) {
        if (!isReviewEligible(application)) {
            if (application.getStatus() != ApplicationStatus.ACCEPTED) {
                throw new ReviewNotAllowedException();
            }
            throw new ProjectNotCompletedException();
        }
    }

    // keep review eligibility check consistent with createReview method
    private boolean isReviewEligible(Application application) {
        return application.getStatus() == ApplicationStatus.ACCEPTED
                && application.getCompletedAt() != null;
    }

    @Transactional(readOnly = true)
    public ReviewSummaryDto userReviews(Long userId) {
        if (!userRepository.existsById(userId)) {
            throw new UserNotFoundException(userId);
        }
        List<ReviewDto> reviews = reviewRepository.findForReviewee(userId).stream()
                .map(this::toDto)
                .toList();
        Double average = reviewRepository.averageRatingForReviewee(userId);
        return new ReviewSummaryDto(userId, average == null ? 0.0 : average, reviews.size(), reviews);
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> activeReviewsForModeration() {
        return reviewRepository.findActiveForModeration().stream()
                .map(this::toDto)
                .toList();
    }

    public void removeReview(Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ReviewNotFoundException(reviewId));
        review.remove();
    }

    private ReviewDto toDto(Review review) {
        Application application = review.getApplication();
        return new ReviewDto(
                review.getId(),
                application.getId(),
                application.getPosting().getId(),
                application.getPosting().getTitle(),
                review.getReviewer().getId(),
                review.getReviewer().getName(),
                review.getReviewee().getId(),
                review.getReviewee().getName(),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt());
    }

    private record ReviewParticipants(User reviewer, User reviewee) {}
}

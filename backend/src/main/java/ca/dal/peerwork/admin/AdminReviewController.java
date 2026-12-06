package ca.dal.peerwork.admin;

import ca.dal.peerwork.review.ReviewService;
import ca.dal.peerwork.review.dto.ReviewDto;
import java.util.List;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** US-45: Administrator review moderation endpoints. */
@RestController
@RequestMapping("/api/v1/admin/reviews")
public class AdminReviewController {

    private final ReviewService reviewService;

    public AdminReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @GetMapping
    public List<ReviewDto> reviews() {
        return reviewService.activeReviewsForModeration();
    }

    // marks review as removed; remains stored in the database but excluded from active queries
    @DeleteMapping("/{reviewId}")
    public void removeReview(@PathVariable Long reviewId) {
        reviewService.removeReview(reviewId);
    }
}

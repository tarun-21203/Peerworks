package ca.dal.peerwork.review;

import ca.dal.peerwork.common.ApiResponse;
import ca.dal.peerwork.review.dto.ApplicationReviewStatusDto;
import ca.dal.peerwork.review.dto.CreateReviewRequest;
import ca.dal.peerwork.review.dto.ReviewDto;
import ca.dal.peerwork.review.dto.ReviewSummaryDto;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @PostMapping("/applications/{applicationId}")
    public ResponseEntity<ApiResponse<ReviewDto>> createReview(
            @PathVariable Long applicationId,
            @Valid @RequestBody CreateReviewRequest request,
            @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(
                ApiResponse.success(reviewService.createReview(userId, applicationId, request)));
    }

    @GetMapping("/applications/{applicationId}")
    public ResponseEntity<ApiResponse<ApplicationReviewStatusDto>> applicationReviewStatus(
            @PathVariable Long applicationId, @AuthenticationPrincipal Long userId) {
        return ResponseEntity.ok(
                ApiResponse.success(reviewService.applicationReviewStatus(userId, applicationId)));
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<ApiResponse<ReviewSummaryDto>> userReviews(@PathVariable Long userId) {
        return ResponseEntity.ok(ApiResponse.success(reviewService.userReviews(userId)));
    }
}

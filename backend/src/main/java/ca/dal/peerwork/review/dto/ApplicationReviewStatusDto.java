package ca.dal.peerwork.review.dto;

import java.time.Instant;

public record ApplicationReviewStatusDto(
        Long applicationId, Instant completedAt, boolean canReview, boolean hasReviewed) {}

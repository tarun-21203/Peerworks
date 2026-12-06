package ca.dal.peerwork.review.dto;

import java.time.Instant;

/**
 * US-43: project application review status.
 * Contains information about the review status of a project application
 * associated with a particular application (not project)
 */

public record ApplicationReviewStatusDto(
        Long applicationId, 
        Instant completedAt, 
        boolean canReview, 
        boolean hasReviewed) {}

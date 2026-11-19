package ca.dal.peerwork.review.dto;

import java.time.Instant;

public record ReviewDto(
        Long id,
        Long applicationId,
        Long postingId,
        String postingTitle,
        Long reviewerId,
        String reviewerName,
        Long revieweeId,
        String revieweeName,
        int rating,
        String comment,
        Instant createdAt) {}

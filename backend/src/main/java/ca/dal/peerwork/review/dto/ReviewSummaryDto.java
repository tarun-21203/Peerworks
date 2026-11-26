package ca.dal.peerwork.review.dto;

import java.util.List;

public record ReviewSummaryDto(Long userId, double averageRating, long reviewCount, List<ReviewDto> reviews) {}

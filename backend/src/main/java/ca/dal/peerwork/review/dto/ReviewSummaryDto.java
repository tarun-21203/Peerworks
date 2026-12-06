package ca.dal.peerwork.review.dto;

import java.util.List;
/**
 * US-44: summary of reviews for a particular user.
 * average rating: the user's average rating over all reviews.
 * review count: the total number of reviews for the user.
 * reviews: a list of individual reviews for the user.
 */
public record ReviewSummaryDto(
    Long userId, 
    double averageRating, 
    long reviewCount, 
    List<ReviewDto> reviews) {}

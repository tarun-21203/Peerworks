package ca.dal.peerwork.review;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    boolean existsByApplicationIdAndReviewerId(Long applicationId, Long reviewerId);

    // fetch associations used by ReviewService.toDto to avoid extra lazy-loading queries
    @Query("""
            SELECT review FROM Review review
            JOIN FETCH review.application application
            JOIN FETCH application.posting posting
            JOIN FETCH review.reviewer reviewer
            JOIN FETCH review.reviewee reviewee
            WHERE review.reviewee.id = :revieweeId AND review.removedAt IS NULL
            ORDER BY review.createdAt DESC
            """)
    List<Review> findForReviewee(@Param("revieweeId") Long revieweeId);

    // fetch associations used by ReviewService.toDto to avoid extra lazy-loading queries
    @Query("""
            SELECT review FROM Review review
            JOIN FETCH review.application application
            JOIN FETCH application.posting posting
            JOIN FETCH review.reviewer reviewer
            JOIN FETCH review.reviewee reviewee
            WHERE review.removedAt IS NULL
            ORDER BY review.createdAt DESC
            """)
    List<Review> findActiveForModeration();

    @Query("""
            SELECT AVG(review.rating) FROM Review review
            WHERE review.reviewee.id = :revieweeId AND review.removedAt IS NULL
            """)
    Double averageRatingForReviewee(@Param("revieweeId") Long revieweeId);
}

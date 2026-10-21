package ca.dal.peerwork.application;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ApplicationRepository extends JpaRepository<Application, Long> {

    @Query("SELECT a FROM Application a JOIN FETCH a.posting JOIN FETCH a.applicant WHERE a.posting.id = :postingId ORDER BY a.createdAt DESC")
    List<Application> findByPostingId(@Param("postingId") Long postingId);

    @Query("SELECT a FROM Application a JOIN FETCH a.posting JOIN FETCH a.applicant WHERE a.applicant.id = :applicantId ORDER BY a.createdAt DESC")
    List<Application> findByApplicantId(@Param("applicantId") Long applicantId);

    Optional<Application> findByPostingIdAndApplicantId(Long postingId, Long applicantId);

    boolean existsByPostingIdAndApplicantId(Long postingId, Long applicantId);

    /**
     * Per posting: all applications and those still to review (status {@code pending}), for the given
     * postings only. Postings without applications are absent.
     */
    @Query("SELECT a.posting.id AS postingId, COUNT(a) AS applicantCount,"
            + " SUM(CASE WHEN a.status = :pending THEN 1 ELSE 0 END) AS toReviewCount"
            + " FROM Application a WHERE a.posting.id IN :postingIds GROUP BY a.posting.id")
    List<PostingApplicantCount> countByPostingIds(
            @Param("postingIds") List<Long> postingIds, @Param("pending") ApplicationStatus pending);

    interface PostingApplicantCount {
        Long getPostingId();

        long getApplicantCount();

        long getToReviewCount();
    }
}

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

    /** Number of applications per posting, for the given postings only (postings with none are absent). */
    @Query("SELECT a.posting.id AS postingId, COUNT(a) AS applicantCount FROM Application a WHERE a.posting.id IN :postingIds GROUP BY a.posting.id")
    List<PostingApplicantCount> countByPostingIds(@Param("postingIds") List<Long> postingIds);

    interface PostingApplicantCount {
        Long getPostingId();

        long getApplicantCount();
    }
}

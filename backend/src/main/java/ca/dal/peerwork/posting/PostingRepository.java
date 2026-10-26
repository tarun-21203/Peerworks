package ca.dal.peerwork.posting;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface PostingRepository extends JpaRepository<Posting, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Posting p JOIN FETCH p.poster WHERE p.id = :postingId")
    Optional<Posting> findByIdForUpdate(@Param("postingId") Long postingId);

    @Query("SELECT p FROM Posting p JOIN FETCH p.poster WHERE p.status = :status ORDER BY p.createdAt DESC")
    List<Posting> findAllByStatusWithPoster(@Param("status") PostingStatus status);

    @Query(
            "SELECT p FROM Posting p JOIN FETCH p.poster WHERE p.status = :status "
                    + "AND (:domain IS NULL OR LOWER(p.domain) = LOWER(:domain)) "
                    + "AND (:commitmentType IS NULL OR p.commitmentType = :commitmentType) "
                    + "AND (:query IS NULL OR ("
                    + "   LOWER(p.title) LIKE LOWER(CONCAT('%', :query, '%')) OR "
                    + "   LOWER(p.skillNeeded) LIKE LOWER(CONCAT('%', :query, '%')) OR "
                    + "   LOWER(p.description) LIKE LOWER(CONCAT('%', :query, '%'))"
                    + ")) "
                    + "ORDER BY p.createdAt DESC")
    List<Posting> findOpenPostingsWithFilters(
            @Param("status") PostingStatus status,
            @Param("domain") String domain,
            @Param("commitmentType") CommitmentType commitmentType,
            @Param("query") String query);

    @Query("SELECT p FROM Posting p JOIN FETCH p.poster WHERE p.poster.id = :posterId ORDER BY p.createdAt DESC")
    List<Posting> findByPosterId(@Param("posterId") Long posterId);

    @Query("SELECT p FROM Posting p JOIN FETCH p.poster ORDER BY p.createdAt DESC")
    List<Posting> findAllWithPoster();
}

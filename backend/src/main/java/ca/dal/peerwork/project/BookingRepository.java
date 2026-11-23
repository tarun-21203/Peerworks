package ca.dal.peerwork.project;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /** The application's most recent booking: the one the project goes by. */
    Optional<Booking> findFirstByApplicationIdOrderByIdDesc(Long applicationId);

    /**
     * US-37: the latest booking of each accepted application the user is the poster or the
     * applicant on, when that booking has one of the given statuses.
     */
    @Query("""
            SELECT b FROM Booking b JOIN FETCH b.application a JOIN FETCH a.posting p
            WHERE b.status IN :statuses
              AND a.status = ca.dal.peerwork.application.ApplicationStatus.ACCEPTED
              AND (a.applicant.id = :userId OR p.poster.id = :userId)
              AND b.id = (SELECT MAX(b2.id) FROM Booking b2 WHERE b2.application = a)
            """)
    List<Booking> findLatestForMember(
            @Param("userId") Long userId, @Param("statuses") Collection<BookingStatus> statuses);

    boolean existsByApplicationIdAndStatusIn(Long applicationId, Collection<BookingStatus> statuses);
}

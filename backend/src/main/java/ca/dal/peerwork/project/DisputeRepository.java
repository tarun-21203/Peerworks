package ca.dal.peerwork.project;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/**
 * US-47: the bookings an administrator looks at as disputes. A dispute is open while its booking
 * is IN_DISPUTE and decided once it has an outcome. The project, its posting and both people are
 * fetched with it, since the admin pages show all of them.
 */
public interface DisputeRepository extends Repository<Booking, Long> {

    /** AC1: every open dispute, the one waiting longest first. */
    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.application a JOIN FETCH a.applicant JOIN FETCH a.posting p JOIN FETCH p.poster
            WHERE b.status = ca.dal.peerwork.project.BookingStatus.IN_DISPUTE
            ORDER BY b.disputeRaisedAt ASC, b.id ASC
            """)
    List<Booking> findOpen();

    /** Disputes already decided, the latest decision first. */
    @Query("""
            SELECT b FROM Booking b
            JOIN FETCH b.application a JOIN FETCH a.applicant JOIN FETCH a.posting p JOIN FETCH p.poster
            WHERE b.disputeOutcome IS NOT NULL
            ORDER BY b.disputeDecidedAt DESC, b.id DESC
            """)
    List<Booking> findDecided();

    /** AC1: the open disputes, or the decided ones for {@code RESOLVED}. */
    default List<Booking> findWithStatus(DisputeStatus status) {
        return status == DisputeStatus.RESOLVED ? findDecided() : findOpen();
    }

    /** The application a booking belongs to, read without loading the booking itself. */
    @Query("SELECT b.application.id FROM Booking b WHERE b.id = :bookingId")
    Optional<Long> findApplicationId(@Param("bookingId") Long bookingId);

    /** A booking that is or was in dispute; a booking never disputed is not a dispute. */
    @Query("""
            SELECT b FROM Booking b
            WHERE b.id = :bookingId
              AND (b.status = ca.dal.peerwork.project.BookingStatus.IN_DISPUTE OR b.disputeOutcome IS NOT NULL)
            """)
    Optional<Booking> findDispute(@Param("bookingId") Long bookingId);
}

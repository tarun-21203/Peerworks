package ca.dal.peerwork.project;

import java.util.Collection;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /** The application's most recent booking: the one the project goes by. */
    Optional<Booking> findFirstByApplicationIdOrderByIdDesc(Long applicationId);

    boolean existsByApplicationIdAndStatusIn(Long applicationId, Collection<BookingStatus> statuses);
}

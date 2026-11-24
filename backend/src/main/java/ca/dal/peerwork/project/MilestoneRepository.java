package ca.dal.peerwork.project;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MilestoneRepository extends JpaRepository<Milestone, Long> {

    /** A booking's milestones, the soonest due first. */
    List<Milestone> findByBookingIdOrderByDueDateAscIdAsc(Long bookingId);

    /** Locked, so an edit, removal or mark done on one milestone run one after another. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM Milestone m WHERE m.id = :milestoneId")
    Optional<Milestone> findByIdForUpdate(@Param("milestoneId") Long milestoneId);
}

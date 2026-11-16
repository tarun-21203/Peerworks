package ca.dal.peerwork.project;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MilestoneRepository extends JpaRepository<Milestone, Long> {

    /** A booking's milestones, the soonest due first. */
    List<Milestone> findByBookingIdOrderByDueDateAscIdAsc(Long bookingId);
}

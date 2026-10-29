package ca.dal.peerwork.notification;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /** Newest first; the id breaks ties between notifications saved in the same second. */
    List<Notification> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    long countByUserIdAndIsReadFalse(Long userId);

    boolean existsByUserIdAndTypeAndRelatedIdAndIsReadFalse(Long userId, String type, Long relatedId);

    List<Notification> findByUserIdAndTypeAndRelatedIdAndIsReadFalse(Long userId, String type, Long relatedId);
}

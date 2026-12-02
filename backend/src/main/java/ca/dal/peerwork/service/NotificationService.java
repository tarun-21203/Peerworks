package ca.dal.peerwork.service;

import ca.dal.peerwork.notification.Notification;
import ca.dal.peerwork.notification.NotificationRepository;
import ca.dal.peerwork.notification.dto.NotificationDto;
import ca.dal.peerwork.user.User;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    public void createNotification(User user, String type, String message, Long relatedId) {
        Notification notification = new Notification(user, type, message, relatedId);
        notificationRepository.save(notification);
    }

    /** Whether the user still has an unread notification of this type about the same thing. */
    @Transactional(readOnly = true)
    public boolean hasUnread(Long userId, String type, Long relatedId) {
        return notificationRepository.existsByUserIdAndTypeAndRelatedIdAndIsReadFalse(userId, type, relatedId);
    }

    /** Reads the user's notifications of this type about the same thing, e.g. when they open it. */
    public void markAsReadFor(Long userId, String type, Long relatedId) {
        List<Notification> unread =
                notificationRepository.findByUserIdAndTypeAndRelatedIdAndIsReadFalse(userId, type, relatedId);
        unread.forEach(notification -> notification.setRead(true));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> getUserNotifications(Long userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(n -> new NotificationDto(
                        n.getId(),
                        n.getType(),
                        n.getMessage(),
                        n.isRead(),
                        n.getRelatedId(),
                        n.getCreatedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    public void markAsRead(Long notificationId, Long userId) {
        notificationRepository.findById(notificationId).ifPresent(n -> {
            if (n.getUser().getId().equals(userId)) {
                n.setRead(true);
            }
        });
    }

    public void markAllAsRead(Long userId) {
        List<Notification> list = notificationRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        for (Notification n : list) {
            n.setRead(true);
        }
    }
}

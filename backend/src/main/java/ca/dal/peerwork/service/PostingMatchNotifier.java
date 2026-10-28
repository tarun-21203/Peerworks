package ca.dal.peerwork.service;

import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingPublishedEvent;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * US-21: when a posting goes live, notifies every student whose interest or
 * skill tags match its domain or skill needed (AC1), never the poster (AC3).
 *
 * <p>Runs as soon as the posting is committed, before the poster's request
 * returns, so the notification is there straight away (AC2). It uses its own
 * transaction: a failure here is logged and never undoes the published posting.
 */
@Service
public class PostingMatchNotifier {

    /** Notification type for a matching posting; the related id is the posting. */
    public static final String POSTING_MATCH = "POSTING_MATCH";

    private final PostingRepository postingRepository;
    private final UserRepository userRepository;
    private final TagService tagService;
    private final NotificationService notificationService;

    public PostingMatchNotifier(
            PostingRepository postingRepository,
            UserRepository userRepository,
            TagService tagService,
            NotificationService notificationService) {
        this.postingRepository = postingRepository;
        this.userRepository = userRepository;
        this.tagService = tagService;
        this.notificationService = notificationService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onPostingPublished(PostingPublishedEvent event) {
        postingRepository.findById(event.postingId())
                .filter(posting -> posting.getStatus() == PostingStatus.OPEN)
                .ifPresent(this::notifyMatchingStudents);
    }

    private void notifyMatchingStudents(Posting posting) {
        Long posterId = posting.getPoster().getId();
        String message = "New " + posting.getDomain() + " posting matches your profile: \""
                + posting.getTitle() + "\"";
        tagService.usersTaggedWith(posting.getDomain(), posting.getSkillNeeded()).stream()
                .filter(userId -> !userId.equals(posterId))
                .forEach(userId -> notificationService.createNotification(
                        userRepository.getReferenceById(userId), POSTING_MATCH, message, posting.getId()));
    }
}

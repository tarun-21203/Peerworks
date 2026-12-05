package ca.dal.peerwork.service;

import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingPublishedEvent;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.Optional;
import java.util.Set;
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

    private static final String MATCH_MESSAGE = "New %s posting matches your profile: \"%s\"";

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
        Optional<Posting> posting = postingRepository.findById(event.postingId());
        posting.filter(PostingMatchNotifier::isOpen).ifPresent(this::notifyMatchingStudents);
    }

    private static boolean isOpen(Posting posting) {
        return posting.getStatus() == PostingStatus.OPEN;
    }

    private void notifyMatchingStudents(Posting posting) {
        Long posterId = posterIdOf(posting);
        Long postingId = posting.getId();
        String message = String.format(MATCH_MESSAGE, posting.getDomain(), posting.getTitle());
        Set<Long> matches = tagService.usersTaggedWith(posting.getDomain(), posting.getSkillNeeded());
        for (Long userId : matches) {
            if (!userId.equals(posterId)) {
                notifyStudent(userId, message, postingId);
            }
        }
    }

    private void notifyStudent(Long userId, String message, Long postingId) {
        User student = userRepository.getReferenceById(userId);
        notificationService.createNotification(student, POSTING_MATCH, message, postingId);
    }

    private static Long posterIdOf(Posting posting) {
        User poster = posting.getPoster();
        return poster.getId();
    }
}

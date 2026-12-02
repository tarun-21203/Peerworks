package ca.dal.peerwork.message;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

/** US-29: the one conversation between a poster and an applicant about an application. */
@Entity
@Table(name = "conversations")
public class Conversation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Application application;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    // US-30: the last message each side has read; null until they first open the conversation.
    @Column(name = "poster_last_read_message_id")
    private Long posterLastReadMessageId;

    @Column(name = "applicant_last_read_message_id")
    private Long applicantLastReadMessageId;

    protected Conversation() {}

    public Conversation(Application application) {
        this.application = application;
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public Application getApplication() {
        return application;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    /** US-30 AC 3: the reader has now seen everything up to and including {@code messageId}. */
    public void markReadBy(Long userId, Long messageId) {
        Posting posting = application.getPosting();
        User poster = posting.getPoster();
        User applicant = application.getApplicant();
        if (userId.equals(poster.getId())) {
            posterLastReadMessageId = later(posterLastReadMessageId, messageId);
        } else if (userId.equals(applicant.getId())) {
            applicantLastReadMessageId = later(applicantLastReadMessageId, messageId);
        }
    }

    private static Long later(Long current, Long messageId) {
        return current == null || messageId > current ? messageId : current;
    }
}

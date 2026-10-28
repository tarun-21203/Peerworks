package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ConversationAccessDeniedException;
import ca.dal.peerwork.exception.DomainExceptions.ConversationReadOnlyException;
import ca.dal.peerwork.exception.DomainExceptions.UserNotFoundException;
import ca.dal.peerwork.message.Conversation;
import ca.dal.peerwork.message.ConversationRepository;
import ca.dal.peerwork.message.Message;
import ca.dal.peerwork.message.MessageRepository;
import ca.dal.peerwork.message.dto.ConversationDto;
import ca.dal.peerwork.message.dto.ConversationSummaryDto;
import ca.dal.peerwork.message.dto.MessageDto;
import ca.dal.peerwork.message.dto.SendMessageRequest;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * US-29 "Message About an Application": the poster and the applicant talk about one application.
 * Nobody else can read or write (AC 2), and once the application is declined or the posting went
 * to someone else, the conversation can still be read but takes no new messages (AC 3).
 * US-30 "View My Conversations": the user's conversations in one list, with unread ones marked.
 * US-31 "Notified of New Messages": a message notifies the other person, once per unread conversation.
 */
@Service
@Transactional
public class MessageService {

    static final String DECLINED_REASON = "This application was declined.";
    static final String FILLED_BY_SOMEONE_ELSE_REASON = "This posting was filled by someone else.";
    static final String NEW_MESSAGE = "NEW_MESSAGE";

    private final ApplicationRepository applicationRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public MessageService(
            ApplicationRepository applicationRepository,
            ConversationRepository conversationRepository,
            MessageRepository messageRepository,
            UserRepository userRepository,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.conversationRepository = conversationRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
    }

    /**
     * AC 1 and AC 3: the full conversation, oldest message first, even before anyone has written.
     * Opening it marks it as read for the reader (US-30 AC 3), along with its notification (US-31).
     */
    public ConversationDto getConversation(Long applicationId, Long userId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        requireParticipant(application, userId);

        String readOnlyReason = readOnlyReason(application);
        List<Message> saved = messageRepository.findByApplicationId(applicationId);
        if (!saved.isEmpty()) {
            saved.get(0).getConversation().markReadBy(userId, saved.get(saved.size() - 1).getId());
        }
        notificationService.markAsReadFor(userId, NEW_MESSAGE, applicationId);
        List<MessageDto> messages = saved.stream()
                .map(message -> toDto(message, userId))
                .toList();
        Posting posting = application.getPosting();
        return new ConversationDto(
                application.getId(),
                posting.getId(),
                posting.getTitle(),
                otherPerson(application, userId).getName(),
                readOnlyReason == null,
                readOnlyReason,
                messages);
    }

    /** AC 1: the first message creates the conversation; AC 3: a read-only one refuses new messages. */
    public MessageDto sendMessage(Long applicationId, SendMessageRequest request, Long senderId) {
        // Locking the application keeps two first messages from creating two conversations.
        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        requireParticipant(application, senderId);
        if (readOnlyReason(application) != null) {
            throw new ConversationReadOnlyException();
        }

        User sender = userRepository.findById(senderId).orElseThrow(() -> new UserNotFoundException(senderId));
        Conversation conversation = conversationRepository.findByApplicationId(applicationId)
                .orElseGet(() -> conversationRepository.save(new Conversation(application)));
        Message saved = messageRepository.save(new Message(conversation, sender, request.body().trim()));
        // The sender has seen the conversation up to their own message.
        conversation.markReadBy(senderId, saved.getId());
        notifyRecipient(application, sender);
        return toDto(saved, senderId);
    }

    /**
     * US-30 AC 1 and AC 2: the user's conversations, the one with the newest message first, each with
     * its latest message and whether the other person wrote something the user has not read.
     */
    @Transactional(readOnly = true)
    public List<ConversationSummaryDto> listConversations(Long userId) {
        Set<Long> unread = new HashSet<>(messageRepository.findUnreadConversationIdsForUser(userId));
        return messageRepository.findLatestPerConversationForUser(userId).stream()
                .map(latest -> {
                    Conversation conversation = latest.getConversation();
                    Application application = conversation.getApplication();
                    Posting posting = application.getPosting();
                    return new ConversationSummaryDto(
                            application.getId(),
                            posting.getId(),
                            posting.getTitle(),
                            otherPerson(application, userId).getName(),
                            latest.getBody(),
                            latest.getCreatedAt(),
                            unread.contains(conversation.getId()));
                })
                .toList();
    }

    /** US-31 AC 1: one unread notification per conversation, however many messages arrive before it is read. */
    private void notifyRecipient(Application application, User sender) {
        User recipient = otherPerson(application, sender.getId());
        if (notificationService.hasUnread(recipient.getId(), NEW_MESSAGE, application.getId())) {
            return;
        }
        String message = sender.getName() + " sent you a message about \"" + application.getPosting().getTitle() + "\"";
        notificationService.createNotification(recipient, NEW_MESSAGE, message, application.getId());
    }

    private void requireParticipant(Application application, Long userId) {
        Long posterId = application.getPosting().getPoster().getId();
        Long applicantId = application.getApplicant().getId();
        if (userId == null || !(userId.equals(posterId) || userId.equals(applicantId))) {
            throw new ConversationAccessDeniedException();
        }
    }

    /** Null while both people can still write; otherwise the reason the conversation is read-only. */
    private String readOnlyReason(Application application) {
        if (application.getStatus() == ApplicationStatus.DECLINED) {
            return DECLINED_REASON;
        }
        if (application.getStatus() == ApplicationStatus.ACCEPTED) {
            return null;
        }
        Posting posting = application.getPosting();
        boolean filled = posting.getStatus() == PostingStatus.FILLED
                || applicationRepository.existsByPostingIdAndStatus(posting.getId(), ApplicationStatus.ACCEPTED);
        return filled ? FILLED_BY_SOMEONE_ELSE_REASON : null;
    }

    private User otherPerson(Application application, Long userId) {
        User poster = application.getPosting().getPoster();
        return poster.getId().equals(userId) ? application.getApplicant() : poster;
    }

    private MessageDto toDto(Message message, Long readerId) {
        User sender = message.getSender();
        return new MessageDto(
                message.getId(),
                sender.getId(),
                sender.getName(),
                message.getBody(),
                sender.getId().equals(readerId),
                message.getCreatedAt());
    }
}

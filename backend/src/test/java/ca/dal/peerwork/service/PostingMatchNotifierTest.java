package ca.dal.peerwork.service;

import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingPublishedEvent;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** US-21 matching rules: who gets a notification when a posting goes live. */
@ExtendWith(MockitoExtension.class)
class PostingMatchNotifierTest {

    private static final String MESSAGE =
            "New Software posting matches your profile: \"Website Development Help\"";

    @Mock PostingRepository postingRepository;
    @Mock UserRepository userRepository;
    @Mock TagService tagService;
    @Mock NotificationService notificationService;

    private PostingMatchNotifier notifier;
    private Posting posting;

    @BeforeEach
    void setUp() {
        notifier = new PostingMatchNotifier(postingRepository, userRepository, tagService, notificationService);
        posting = new Posting(
                user(1L, "Sarah Chen"),
                "Website Development Help",
                "Turn Figma designs into React components.",
                "React",
                "Software",
                "10 hrs/week",
                CommitmentType.PART_TIME,
                new BigDecimal("20.00"));
        ReflectionTestUtils.setField(posting, "id", 10L);
    }

    // AC1: each student whose interests or skills match the domain or skill needed is notified.
    @Test
    void notifiesEveryStudentWhoseTagsMatchThePosting() {
        User priya = user(2L, "Priya Nair");
        User liam = user(3L, "Liam Fraser");
        when(postingRepository.findById(10L)).thenReturn(Optional.of(posting));
        when(tagService.usersTaggedWith("Software", "React")).thenReturn(Set.of(2L, 3L));
        when(userRepository.getReferenceById(2L)).thenReturn(priya);
        when(userRepository.getReferenceById(3L)).thenReturn(liam);

        notifier.onPostingPublished(new PostingPublishedEvent(10L));

        verify(notificationService).createNotification(priya, PostingMatchNotifier.POSTING_MATCH, MESSAGE, 10L);
        verify(notificationService).createNotification(liam, PostingMatchNotifier.POSTING_MATCH, MESSAGE, 10L);
    }

    // AC3: the poster shares the interest but is never notified about their own posting.
    @Test
    void neverNotifiesThePoster() {
        User priya = user(2L, "Priya Nair");
        when(postingRepository.findById(10L)).thenReturn(Optional.of(posting));
        when(tagService.usersTaggedWith("Software", "React")).thenReturn(Set.of(1L, 2L));
        when(userRepository.getReferenceById(2L)).thenReturn(priya);

        notifier.onPostingPublished(new PostingPublishedEvent(10L));

        verify(userRepository, never()).getReferenceById(1L);
        verify(notificationService).createNotification(priya, PostingMatchNotifier.POSTING_MATCH, MESSAGE, 10L);
    }

    // AC3: nobody with a matching interest means nobody is notified.
    @Test
    void notifiesNobodyWhenNoInterestMatches() {
        when(postingRepository.findById(10L)).thenReturn(Optional.of(posting));
        when(tagService.usersTaggedWith("Software", "React")).thenReturn(Set.of());

        notifier.onPostingPublished(new PostingPublishedEvent(10L));

        verifyNoInteractions(notificationService);
    }

    // Only a live posting is announced, e.g. not one that was closed straight away.
    @Test
    void ignoresAPostingThatIsNoLongerOpen() {
        posting.setStatus(PostingStatus.CLOSED);
        when(postingRepository.findById(10L)).thenReturn(Optional.of(posting));

        notifier.onPostingPublished(new PostingPublishedEvent(10L));

        verifyNoInteractions(tagService, notificationService);
    }

    @Test
    void ignoresAPostingThatNoLongerExists() {
        when(postingRepository.findById(10L)).thenReturn(Optional.empty());

        notifier.onPostingPublished(new PostingPublishedEvent(10L));

        verifyNoInteractions(tagService, notificationService);
    }

    private static User user(Long id, String name) {
        User user = new User(name, name.toLowerCase().replace(' ', '.') + "@dal.ca", "hash", Role.STUDENT);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }
}

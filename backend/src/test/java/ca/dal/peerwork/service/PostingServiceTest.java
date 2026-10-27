package ca.dal.peerwork.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.exception.ProfileExceptions.ProfileIncompleteException;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingPublishedEvent;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class PostingServiceTest {

    @Mock PostingRepository postingRepository;
    @Mock ProfileRepository profileRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock UserRepository userRepository;
    @Mock ProfileService profileService;
    @Mock TagService tagService;
    @Mock ApplicationEventPublisher eventPublisher;

    private PostingService postingService;
    private User poster;

    @BeforeEach
    void setUp() {
        postingService = new PostingService(
                postingRepository,
                profileRepository,
                applicationRepository,
                userRepository,
                profileService,
                tagService,
                eventPublisher);
        poster = new User("Sarah Chen", "sarah@dal.ca", "hash", Role.STUDENT);
        ReflectionTestUtils.setField(poster, "id", 1L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(poster));
    }

    @Test
    void createPosting_withoutActiveProfile_throwsAndSavesNothing() {
        doThrow(new ProfileIncompleteException()).when(profileService).requireActiveProfile(1L);

        assertThrows(ProfileIncompleteException.class, () -> postingService.createPosting(request(), 1L));

        verify(postingRepository, never()).save(any());
        verify(eventPublisher, never()).publishEvent(any(Object.class));
    }

    @Test
    void createPosting_withActiveProfile_savesOpenPostingWithSkillNeeded() {
        stubSaveWithId(10L);

        postingService.createPosting(request(), 1L);

        ArgumentCaptor<Posting> captor = ArgumentCaptor.forClass(Posting.class);
        verify(postingRepository).save(captor.capture());
        assertEquals(PostingStatus.OPEN, captor.getValue().getStatus());
        assertEquals("Java", captor.getValue().getSkillNeeded());
    }

    // US-21: a published posting announces itself so matching students can be notified.
    @Test
    void createPosting_publishesPostingPublishedEventWithTheSavedId() {
        stubSaveWithId(10L);

        postingService.createPosting(request(), 1L);

        verify(eventPublisher).publishEvent(new PostingPublishedEvent(10L));
    }

    private void stubSaveWithId(Long id) {
        when(postingRepository.save(any(Posting.class))).thenAnswer(invocation -> {
            Posting saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", id);
            when(postingRepository.findById(id)).thenReturn(Optional.of(saved));
            return saved;
        });
    }

    private CreatePostingRequest request() {
        return new CreatePostingRequest(
                "Tutor for CSCI 2110",
                "Weekly help with data structures assignments.",
                "Java",
                "Tutoring",
                "3 hrs/week",
                "PART_TIME",
                new BigDecimal("22.50"));
    }
}

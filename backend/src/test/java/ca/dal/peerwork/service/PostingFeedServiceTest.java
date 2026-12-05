package ca.dal.peerwork.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.PostingFeedFilter;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.user.UserRepository;
import org.springframework.context.ApplicationEventPublisher;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** US-13: how the feed turns profile interests into a domain filter. */
@ExtendWith(MockitoExtension.class)
class PostingFeedServiceTest {

    @Mock PostingRepository postingRepository;
    @Mock ProfileRepository profileRepository;
    @Mock ApplicationRepository applicationRepository;
    @Mock UserRepository userRepository;
    @Mock ProfileService profileService;
    @Mock TagService tagService;
    @Mock ApplicationEventPublisher eventPublisher;

    private PostingService postingService;

    @BeforeEach
    void setUp() {
        postingService = new PostingService(
                postingRepository, profileRepository, applicationRepository, userRepository, profileService, tagService, eventPublisher);
        when(postingRepository.findOpenPostingsWithFilters(
                        any(), any(), anyBoolean(), anyList(), any(), any()))
                .thenReturn(List.of());
    }

    @Test
    void matchInterests_filtersByLowerCasedInterestNames() {
        when(tagService.interestsOf(7L))
                .thenReturn(List.of(new TagDto(1L, "Data Science"), new TagDto(2L, "Design")));

        postingService.getOpenPostings(new PostingFeedFilter(null, null, null, true), 7L);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(false), eq(List.of("data science", "design")), isNull(), isNull());
    }

    @Test
    void matchInterests_withoutInterests_returnsEveryDomain() {
        when(tagService.interestsOf(7L)).thenReturn(List.of());

        postingService.getOpenPostings(new PostingFeedFilter(null, null, null, true), 7L);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), isNull(), isNull());
    }

    @Test
    void matchInterests_withChosenDomain_ignoresInterests() {
        postingService.getOpenPostings(new PostingFeedFilter("Software", null, null, true), 7L);

        verify(tagService, never()).interestsOf(any());
        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), eq("Software"), eq(true), anyList(), isNull(), isNull());
    }

    @Test
    void matchInterests_anonymous_doesNotLookUpInterests() {
        postingService.getOpenPostings(new PostingFeedFilter(null, null, null, true), null);

        verify(tagService, never()).interestsOf(any());
        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), isNull(), isNull());
    }

    @Test
    void matchInterestsOff_doesNotLookUpInterests() {
        postingService.getOpenPostings(new PostingFeedFilter(null, null, null, false), 7L);

        verify(tagService, never()).interestsOf(any());
    }
}

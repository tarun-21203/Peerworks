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
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.PostingFeedFilter;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.user.UserRepository;
import org.springframework.context.ApplicationEventPublisher;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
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

    // US-12: every "any" spelling the feed accepts means no commitment filter.
    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {"  ", "ALL", "all", "ANY", "Any", "Any commitment", "any COMMITMENT"})
    void anyCommitmentSpelling_filtersNothing(String commitment) {
        postingService.getOpenPostings(new PostingFeedFilter(null, commitment, null, false), null);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), isNull(), isNull());
    }

    @ParameterizedTest
    @ValueSource(strings = {"PART_TIME", "part-time", "Part time"})
    void commitmentSpelling_mapsToItsType(String commitment) {
        postingService.getOpenPostings(new PostingFeedFilter(null, commitment, null, false), null);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), eq(CommitmentType.PART_TIME), isNull());
    }

    @Test
    void unknownCommitment_isIgnored() {
        postingService.getOpenPostings(new PostingFeedFilter(null, "weekends", null, false), null);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), isNull(), isNull());
    }

    // US-12: "All" (any case) or no domain means every domain; a real domain is trimmed.
    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = {" ", "All", "ALL"})
    void anyDomainSpelling_filtersNothing(String domain) {
        postingService.getOpenPostings(new PostingFeedFilter(domain, null, null, false), null);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), isNull(), eq(true), anyList(), isNull(), isNull());
    }

    @Test
    void chosenDomain_isTrimmed() {
        postingService.getOpenPostings(new PostingFeedFilter("  Design ", null, null, false), null);

        verify(postingRepository).findOpenPostingsWithFilters(
                eq(PostingStatus.OPEN), eq("Design"), eq(true), anyList(), isNull(), isNull());
    }
}

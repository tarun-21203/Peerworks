package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationRepository.PostingApplicantCount;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotEditableException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.UnauthorizedPostingAccessException;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingPublishedEvent;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.posting.dto.MyPostingDto;
import ca.dal.peerwork.posting.dto.PostingDetailDto;
import ca.dal.peerwork.posting.dto.PostingFeedFilter;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import ca.dal.peerwork.user.Role;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PostingService {

    private final PostingRepository postingRepository;
    private final ProfileRepository profileRepository;
    private final ApplicationRepository applicationRepository;
    private final UserRepository userRepository;
    private final ProfileService profileService;
    private final TagService tagService;
    private final ApplicationEventPublisher eventPublisher;

    public PostingService(
            PostingRepository postingRepository,
            ProfileRepository profileRepository,
            ApplicationRepository applicationRepository,
            UserRepository userRepository,
            ProfileService profileService,
            TagService tagService,
            ApplicationEventPublisher eventPublisher) {
        this.postingRepository = postingRepository;
        this.profileRepository = profileRepository;
        this.applicationRepository = applicationRepository;
        this.userRepository = userRepository;
        this.profileService = profileService;
        this.tagService = tagService;
        this.eventPublisher = eventPublisher;
    }

    /**
     * US-13: with {@code matchInterests}, the feed is limited to the domains named by the user's
     * profile interests. A chosen domain wins over the interests, and a user with no interests
     * (or no login) sees every open posting.
     */
    @Transactional(readOnly = true)
    public List<PostingSummaryDto> getOpenPostings(PostingFeedFilter filter, Long userId) {
        String domain = filter.domain();
        String query = filter.query();
        CommitmentType commitment = parseCommitmentType(filter.commitmentType());
        String cleanedDomain = isAnyDomain(domain) ? null : domain.trim();
        String cleanedQuery = (query != null && !query.isBlank()) ? query.trim() : null;

        boolean useInterests = filter.matchInterests() && cleanedDomain == null && userId != null;
        List<String> interestDomains = useInterests ? interestDomainsOf(userId) : List.of();
        boolean anyDomain = interestDomains.isEmpty();

        List<Posting> postings = postingRepository.findOpenPostingsWithFilters(
                PostingStatus.OPEN,
                cleanedDomain,
                anyDomain,
                anyDomain ? List.of("") : interestDomains,
                commitment,
                cleanedQuery);

        Map<Long, String> departments = departmentsOf(postings);
        return postings.stream().map(p -> mapToSummary(p, departments)).toList();
    }

    /** US-13: the names of the user's interests, lower-cased to match posting domains. */
    private List<String> interestDomainsOf(Long userId) {
        return tagService.interestsOf(userId).stream()
                .map(interest -> interest.name().toLowerCase(Locale.ROOT))
                .toList();
    }

    /** The department of each poster in the feed, by poster id, read in one query. */
    private Map<Long, String> departmentsOf(List<Posting> postings) {
        if (postings.isEmpty()) {
            return Map.of();
        }
        List<Long> posterIds = postings.stream().map(PostingService::posterIdOf).distinct().toList();
        List<Profile> profiles = profileRepository.findByUserIdsWithDepartment(posterIds);
        return profiles.stream().collect(Collectors.toMap(PostingService::userIdOf, Profile::getDepartment));
    }

    private static Long posterIdOf(Posting posting) {
        User poster = posting.getPoster();
        return poster.getId();
    }

    private static Long userIdOf(Profile profile) {
        User user = profile.getUser();
        return user.getId();
    }

    @Transactional(readOnly = true)
    public PostingDetailDto getPostingDetails(Long postingId, Long currentUserId) {
        Posting posting = postingRepository.findById(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));
        User poster = posting.getPoster();
        // Hide removed postings from non-administrators as if they were missing.
        if (posting.getStatus() == PostingStatus.REMOVED && !isAdministrator(currentUserId)) {
            throw new PostingNotFoundException(postingId);
        }

        String department = profileRepository.findByUserId(poster.getId())
                .map(Profile::getDepartment)
                .orElse("Student");

        Application application = applicationOf(postingId, currentUserId);
        boolean isOwner = currentUserId != null && currentUserId.equals(poster.getId());
        boolean hasApplied = application != null;
        Long myApplicationId = application == null ? null : application.getId();
        boolean isAcceptedApplicant =
                application != null && application.getStatus() == ApplicationStatus.ACCEPTED;
        // Only the poster and accepted applicant can see the poster's email address.
        String posterEmail = isOwner || isAcceptedApplicant ? poster.getEmail() : null;

        return new PostingDetailDto(
                posting.getId(),
                posting.getTitle(),
                posting.getDescription(),
                posting.getSkillNeeded(),
                posting.getDomain(),
                posting.getTimeCommitment(),
                posting.getCommitmentType().name(),
                posting.getCompensation(),
                posting.getStatus().name(),
                poster.getId(),
                poster.getName(),
                department,
                posterEmail,
                posting.getCreatedAt(),
                hasApplied,
                isOwner,
                myApplicationId);
    }
    
    /** admin user can view removed postings, others cannot */
    private boolean isAdministrator(Long userId) {
        return userId != null
                && userRepository.findById(userId)
                        .map(user -> user.getRole() == Role.ADMIN)
                        .orElse(false);
    }

    public PostingDetailDto createPosting(CreatePostingRequest request, Long posterId) {
        User poster = findUser(posterId);

        // US-07: only students with an active profile (US-04 AC3) may publish.
        profileService.requireActiveProfile(posterId);

        CommitmentType commitment = parseCommitmentType(request.commitmentType());
        if (commitment == null) {
            commitment = CommitmentType.PART_TIME;
        }

        Posting posting = new Posting(
                poster,
                request.title(),
                request.description(),
                request.skillNeeded(),
                request.domain(),
                request.timeCommitment(),
                commitment,
                request.compensation());

        Posting saved = postingRepository.save(posting);
        // US-21: the posting is live; students whose interests match get notified.
        eventPublisher.publishEvent(new PostingPublishedEvent(saved.getId()));
        return getPostingDetails(saved.getId(), posterId);
    }

    /** US-10 AC1: the poster updates an open posting; the create-posting field rules still apply. */
    public PostingDetailDto updatePosting(Long postingId, CreatePostingRequest request, Long posterId) {
        Posting posting = findOwnPosting(postingId, posterId);
        if (posting.getStatus() != PostingStatus.OPEN) {
            throw new PostingNotEditableException();
        }

        CommitmentType commitment = parseCommitmentType(request.commitmentType());
        posting.setTitle(request.title());
        posting.setDescription(request.description());
        posting.setSkillNeeded(request.skillNeeded());
        posting.setDomain(request.domain());
        posting.setTimeCommitment(request.timeCommitment());
        posting.setCommitmentType(commitment != null ? commitment : posting.getCommitmentType());
        posting.setCompensation(request.compensation());
        return getPostingDetails(posting.getId(), posterId);
    }

    /** US-10 AC2: the poster closes their posting, which removes it from the feed and stops applications. */
    public PostingDetailDto closePosting(Long postingId, Long posterId) {
        Posting posting = findOwnPosting(postingId, posterId);
        posting.setStatus(PostingStatus.CLOSED);
        return getPostingDetails(posting.getId(), posterId);
    }

    private Posting findOwnPosting(Long postingId, Long posterId) {
        Posting posting = postingRepository.findById(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));
        User poster = posting.getPoster();
        if (!poster.getId().equals(posterId)) {
            throw new UnauthorizedPostingAccessException();
        }
        return posting;
    }

    /** US-09: the poster's own postings, newest first, with status, applicants and how many to review. */
    @Transactional(readOnly = true)
    public List<MyPostingDto> getUserPostings(Long userId) {
        List<Posting> own = postingRepository.findByPosterId(userId);
        List<Posting> postings =
                own.stream().filter(posting -> posting.getStatus() != PostingStatus.REMOVED).toList();
        if (postings.isEmpty()) {
            return List.of();
        }
        List<Long> postingIds = postings.stream().map(Posting::getId).toList();
        List<PostingApplicantCount> rows =
                applicationRepository.countByPostingIds(postingIds, ApplicationStatus.PENDING);
        Map<Long, PostingApplicantCount> counts = byPostingId(rows);
        return postings.stream().map(posting -> myPostingOf(posting, counts.get(posting.getId()))).toList();
    }

    private static Map<Long, PostingApplicantCount> byPostingId(List<PostingApplicantCount> rows) {
        return rows.stream().collect(Collectors.toMap(PostingApplicantCount::getPostingId, count -> count));
    }

    /** The viewer's own application to the posting, or null for an anonymous viewer or one who never applied. */
    private Application applicationOf(Long postingId, Long viewerId) {
        if (viewerId == null) {
            return null;
        }
        return applicationRepository.findByPostingIdAndApplicantId(postingId, viewerId).orElse(null);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + userId));
    }

    /** One of the poster's postings with its applicants; a posting nobody applied to has no count row. */
    private static MyPostingDto myPostingOf(Posting posting, PostingApplicantCount count) {
        long applicants = count == null ? 0L : count.getApplicantCount();
        long toReview = count == null ? 0L : count.getToReviewCount();
        CommitmentType commitmentType = posting.getCommitmentType();
        PostingStatus status = posting.getStatus();
        return new MyPostingDto(
                posting.getId(),
                posting.getTitle(),
                posting.getSkillNeeded(),
                posting.getDomain(),
                posting.getTimeCommitment(),
                commitmentType.name(),
                posting.getCompensation(),
                status.name(),
                posting.getCreatedAt(),
                applicants,
                toReview);
    }

    private PostingSummaryDto mapToSummary(Posting p, Map<Long, String> departments) {
        String dept = departments.getOrDefault(p.getPoster().getId(), "Student");
        return new PostingSummaryDto(
                p.getId(),
                p.getTitle(),
                p.getDescription(),
                p.getSkillNeeded(),
                p.getDomain(),
                p.getTimeCommitment(),
                p.getCommitmentType().name(),
                p.getCompensation(),
                p.getStatus().name(),
                p.getPoster().getId(),
                p.getPoster().getName(),
                dept,
                p.getCreatedAt());
    }

    /** The feed's "All" pill, or no domain at all, means every domain. */
    private static boolean isAnyDomain(String domain) {
        return domain == null || domain.isBlank() || "All".equalsIgnoreCase(domain);
    }

    /** The commitment dropdown's "any" choices, as the frontend and older clients send them. */
    private static final Set<String> ANY_COMMITMENT = Set.of("all", "any", "any commitment");

    private static boolean isAnyCommitment(String value) {
        if (value == null || value.isBlank()) {
            return true;
        }
        return ANY_COMMITMENT.contains(value.toLowerCase(Locale.ROOT));
    }

    private CommitmentType parseCommitmentType(String value) {
        if (isAnyCommitment(value)) {
            return null;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT).replace("-", "_").replace(" ", "_");
        try {
            return CommitmentType.valueOf(normalized);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}

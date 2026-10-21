package ca.dal.peerwork.service;

import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationRepository.PostingApplicantCount;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotFoundException;
import ca.dal.peerwork.posting.CommitmentType;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.CreatePostingRequest;
import ca.dal.peerwork.posting.dto.MyPostingDto;
import ca.dal.peerwork.posting.dto.PostingDetailDto;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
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

    public PostingService(
            PostingRepository postingRepository,
            ProfileRepository profileRepository,
            ApplicationRepository applicationRepository,
            UserRepository userRepository,
            ProfileService profileService) {
        this.postingRepository = postingRepository;
        this.profileRepository = profileRepository;
        this.applicationRepository = applicationRepository;
        this.userRepository = userRepository;
        this.profileService = profileService;
    }

    @Transactional(readOnly = true)
    public List<PostingSummaryDto> getOpenPostings(String domain, String commitmentType, String query) {
        CommitmentType commitment = parseCommitmentType(commitmentType);
        String cleanedDomain = (domain != null && !domain.isBlank() && !domain.equalsIgnoreCase("All")) ? domain.trim() : null;
        String cleanedQuery = (query != null && !query.isBlank()) ? query.trim() : null;

        List<Posting> postings = postingRepository.findOpenPostingsWithFilters(
                PostingStatus.OPEN, cleanedDomain, commitment, cleanedQuery);

        Map<Long, String> departments =
                postings.isEmpty()
                        ? Map.of()
                        : profileRepository
                                .findByUserIdsWithDepartment(
                                        postings.stream()
                                                .map(posting -> posting.getPoster().getId())
                                                .distinct()
                                                .toList())
                                .stream()
                                .collect(
                                        Collectors.toMap(
                                                profile -> profile.getUser().getId(),
                                                Profile::getDepartment));

        return postings.stream().map(p -> mapToSummary(p, departments)).toList();
    }

    @Transactional(readOnly = true)
    public PostingDetailDto getPostingDetails(Long postingId, Long currentUserId) {
        Posting posting = postingRepository.findById(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));

        String department = profileRepository.findByUserId(posting.getPoster().getId())
                .map(Profile::getDepartment)
                .orElse("Student");

        boolean hasApplied = false;
        boolean isOwner = false;

        if (currentUserId != null) {
            hasApplied = applicationRepository.existsByPostingIdAndApplicantId(postingId, currentUserId);
            isOwner = posting.getPoster().getId().equals(currentUserId);
        }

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
                posting.getPoster().getId(),
                posting.getPoster().getName(),
                department,
                posting.getPoster().getEmail(),
                posting.getCreatedAt(),
                hasApplied,
                isOwner);
    }

    public PostingDetailDto createPosting(CreatePostingRequest request, Long posterId) {
        User poster = userRepository.findById(posterId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + posterId));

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
        return getPostingDetails(saved.getId(), posterId);
    }

    /** US-09: the poster's own postings, newest first, with status, applicants and how many to review. */
    @Transactional(readOnly = true)
    public List<MyPostingDto> getUserPostings(Long userId) {
        List<Posting> postings = postingRepository.findByPosterId(userId);
        if (postings.isEmpty()) {
            return List.of();
        }
        Map<Long, PostingApplicantCount> counts = applicationRepository
                .countByPostingIds(postings.stream().map(Posting::getId).toList(), ApplicationStatus.PENDING)
                .stream()
                .collect(Collectors.toMap(PostingApplicantCount::getPostingId, count -> count));

        return postings.stream()
                .map(p -> new MyPostingDto(
                        p.getId(),
                        p.getTitle(),
                        p.getSkillNeeded(),
                        p.getDomain(),
                        p.getTimeCommitment(),
                        p.getCommitmentType().name(),
                        p.getCompensation(),
                        p.getStatus().name(),
                        p.getCreatedAt(),
                        counts.containsKey(p.getId()) ? counts.get(p.getId()).getApplicantCount() : 0L,
                        counts.containsKey(p.getId()) ? counts.get(p.getId()).getToReviewCount() : 0L))
                .toList();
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

    private CommitmentType parseCommitmentType(String value) {
        if (value == null || value.isBlank() || value.equalsIgnoreCase("ALL") || value.equalsIgnoreCase("ANY") || value.equalsIgnoreCase("Any commitment")) {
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

package ca.dal.peerwork.service;

import ca.dal.peerwork.admin.dto.AdminAccessDto;
import ca.dal.peerwork.admin.dto.AdminOverviewDto;
import ca.dal.peerwork.admin.dto.AdminUserDto;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.AccountSuspendedException;
import ca.dal.peerwork.exception.DomainExceptions.CannotSuspendAdminException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.UserAlreadySuspendedException;
import ca.dal.peerwork.exception.DomainExceptions.UserNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.UserNotSuspendedException;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.posting.dto.PostingSummaryDto;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.Role;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Backs the admin area (US-25 to US-28, US-46). Every endpoint here is reached only
 * through {@code /api/v1/admin/**}, which SecurityConfig restricts to
 * administrators.
 */
@Service
@Transactional(readOnly = true)
public class AdminService {

    static final String ACCOUNT_SUSPENDED = "ACCOUNT_SUSPENDED";
    static final String ACCOUNT_REINSTATED = "ACCOUNT_REINSTATED";
    static final String POST_REMOVED = "POST_REMOVED";
    static final String POST_REMOVED_MESSAGE = "Your post was removed by an administrator. Reason: ";
    static final String SUSPENDED_MESSAGE = AccountSuspendedException.MESSAGE + " Reason: ";
    static final String REINSTATED_MESSAGE =
            "Your account has been reinstated. You can use PeerWork again.";

    private final UserRepository userRepository;
    private final PostingRepository postingRepository;
    private final ProfileRepository profileRepository;
    private final ApplicationRepository applicationRepository;
    private final NotificationService notificationService;

    public AdminService(
            UserRepository userRepository,
            PostingRepository postingRepository,
            ProfileRepository profileRepository,
            ApplicationRepository applicationRepository,
            NotificationService notificationService) {
        this.userRepository = userRepository;
        this.postingRepository = postingRepository;
        this.profileRepository = profileRepository;
        this.applicationRepository = applicationRepository;
        this.notificationService = notificationService;
    }

    /** US-25 AC1: identity of the signed-in administrator, for the access check. */
    public AdminAccessDto accessInfo(Long userId) {
        return AdminAccessDto.from(findAuthenticatedUser(userId));
    }

    private User findAuthenticatedUser(Long userId) {
        Optional<User> user = userRepository.findById(userId);
        return user.orElseThrow(() -> new IllegalStateException("Authenticated user not found: " + userId));
    }

    /** US-26 AC1: every registered user, in registration order. */
    public List<AdminUserDto> listUsers() {
        return userRepository.findAll(Sort.by(Sort.Direction.ASC, "id")).stream()
                .map(AdminUserDto::from)
                .toList();
    }

    /** US-26 AC2: all postings created by one user, in every status, newest first. */
    public List<PostingSummaryDto> listUserPostings(Long userId) {
        User user = findUser(userId);
        String department =
                profileRepository
                        .findByUserId(userId)
                        .map(Profile::getDepartment)
                        .orElse("Student");
        return postingRepository.findByPosterId(userId).stream()
                .map(p -> mapToSummary(p, user, department))
                .toList();
    }

    /** US-27 AC1: every posting on the platform, in every status, newest first. */
    public List<PostingSummaryDto> listAllPostings() {
        List<Posting> postings = postingRepository.findAllWithPoster();
        Map<Long, String> departments = departmentsFor(postings);
        return postings.stream()
                .map(p -> mapToSummary(p, posterOf(p), departmentOf(p, departments)))
                .toList();
    }

    private Map<Long, String> departmentsFor(List<Posting> postings) {
        if (postings.isEmpty()) {
            return Map.of();
        }
        List<Profile> profiles = profileRepository.findByUserIdsWithDepartment(posterIds(postings));
        return profiles.stream()
                .collect(Collectors.toMap(profile -> userIdOf(profile), Profile::getDepartment));
    }

    private List<Long> posterIds(List<Posting> postings) {
        return postings.stream().map(this::posterId).distinct().toList();
    }

    private User posterOf(Posting posting) {
        return posting.getPoster();
    }

    private Long posterId(Posting posting) {
        User poster = posting.getPoster();
        return poster.getId();
    }

    private Long userIdOf(Profile profile) {
        User user = profile.getUser();
        return user.getId();
    }

    private String departmentOf(Posting posting, Map<Long, String> departments) {
        return departments.getOrDefault(posterId(posting), "Student");
    }

    /** US-47 AC1: remove a posting once and notify its poster with the administrator's reason. */
    @Transactional
    public void removePosting(Long postingId, String reason) {
        Posting posting = findPostingForUpdate(postingId);
        if (posting.getStatus() == PostingStatus.REMOVED) {
            return;
        }

        String cleanedReason = reason.trim();
        posting.remove(cleanedReason);
        String message = POST_REMOVED_MESSAGE + cleanedReason;
        notificationService.createNotification(posting.getPoster(), POST_REMOVED, message, posting.getId());
    }

    private Posting findPostingForUpdate(Long postingId) {
        Optional<Posting> posting = postingRepository.findByIdForUpdate(postingId);
        return posting.orElseThrow(() -> new PostingNotFoundException(postingId));
    }

    /**
     * US-46 AC1: suspend a student with the administrator's reason and tell
     * them in their notifications. Administrators, including the one asking,
     * cannot be suspended.
     */
    @Transactional
    public AdminUserDto suspendUser(Long userId, String reason) {
        User user = findUser(userId);
        if (user.getRole() == Role.ADMIN) {
            throw new CannotSuspendAdminException();
        }
        if (user.isSuspended()) {
            throw new UserAlreadySuspendedException(userId);
        }
        user.suspend(reason.trim());
        String message = SUSPENDED_MESSAGE + user.getSuspensionReason();
        notificationService.createNotification(user, ACCOUNT_SUSPENDED, message, null);
        return AdminUserDto.from(user);
    }

    /** US-46 AC3: reinstate a suspended user and tell them in their notifications. */
    @Transactional
    public AdminUserDto reinstateUser(Long userId) {
        User user = findUser(userId);
        if (!user.isSuspended()) {
            throw new UserNotSuspendedException(userId);
        }
        user.reinstate();
        notificationService.createNotification(user, ACCOUNT_REINSTATED, REINSTATED_MESSAGE, null);
        return AdminUserDto.from(user);
    }

    private User findUser(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new UserNotFoundException(userId));
    }

    /** US-28: live counts of users, posts and matches (matches = ACCEPTED applications). */
    public AdminOverviewDto overview() {
        long userCount = userRepository.count();
        long postingCount = postingRepository.count();
        long matchCount = applicationRepository.countByStatus(ApplicationStatus.ACCEPTED);
        return new AdminOverviewDto(userCount, postingCount, matchCount);
    }

    private PostingSummaryDto mapToSummary(Posting p, User poster, String department) {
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
                poster.getId(),
                poster.getName(),
                department,
                p.getCreatedAt());
    }
}

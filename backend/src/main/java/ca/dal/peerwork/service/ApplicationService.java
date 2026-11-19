package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.dto.ApplicationDto;
import ca.dal.peerwork.application.dto.ApplyPostingRequest;
import ca.dal.peerwork.exception.DomainExceptions.AlreadyAppliedException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationAcceptanceConflictException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotAcceptedException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotPendingException;
import ca.dal.peerwork.exception.DomainExceptions.CannotApplyToOwnPostingException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotOpenException;
import ca.dal.peerwork.exception.DomainExceptions.UnauthorizedPostingAccessException;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ApplicationService {

    static final String NEW_APPLICATION = "NEW_APPLICATION";
    static final String APPLICATION_ACCEPTED = "APPLICATION_ACCEPTED";
    static final String APPLICATION_NOT_SELECTED = "APPLICATION_NOT_SELECTED";

    private final ApplicationRepository applicationRepository;
    private final PostingRepository postingRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final TagService tagService;
    private final NotificationService notificationService;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            PostingRepository postingRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            TagService tagService,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.postingRepository = postingRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
        this.tagService = tagService;
        this.notificationService = notificationService;
    }

    public ApplicationDto applyToPosting(Long postingId, ApplyPostingRequest request, Long applicantId) {
        Posting posting = postingRepository.findById(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));

        if (posting.getStatus() != PostingStatus.OPEN) {
            throw new PostingNotOpenException();
        }

        if (posting.getPoster().getId().equals(applicantId)) {
            throw new CannotApplyToOwnPostingException();
        }

        if (applicationRepository.existsByPostingIdAndApplicantId(postingId, applicantId)) {
            throw new AlreadyAppliedException();
        }

        User applicant = userRepository.findById(applicantId)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + applicantId));

        Application application = new Application(posting, applicant, request.shortNote());
        Application saved = applicationRepository.save(application);

        // US-23: the poster hears about the new applicant; the posting leads to its applicants.
        notificationService.createNotification(
                posting.getPoster(),
                NEW_APPLICATION,
                applicant.getName() + " applied to your posting: \"" + posting.getTitle() + "\"",
                posting.getId());

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<ApplicationDto> getUserApplications(Long applicantId) {
        // US-15 AC3: the poster's contact is shared only once the application is accepted.
        return applicationRepository.findByApplicantId(applicantId).stream()
                .map(application -> toDto(application, application.getStatus() == ApplicationStatus.ACCEPTED))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationDto> getPostingApplications(Long postingId, Long posterId) {
        Posting posting = postingRepository.findById(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));

        if (!posting.getPoster().getId().equals(posterId)) {
            throw new UnauthorizedPostingAccessException();
        }

        return applicationRepository.findByPostingId(postingId).stream()
                .map(this::toDto)
                .toList();
    }

    public ApplicationDto acceptApplication(Long applicationId, Long posterId) {
        Long postingId = applicationRepository.findPostingIdById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        Posting posting = postingRepository.findByIdForUpdate(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));

        if (!posting.getPoster().getId().equals(posterId)) {
            throw new UnauthorizedPostingAccessException();
        }

        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        if (application.getStatus() != ApplicationStatus.PENDING) {
            throw new ApplicationNotPendingException(applicationId);
        }
        if (applicationRepository.existsByPostingIdAndStatus(postingId, ApplicationStatus.ACCEPTED)) {
            throw new ApplicationAcceptanceConflictException(postingId);
        }

        List<Application> remainingPendingApplications = applicationRepository
                .findByPostingIdAndStatusAndIdNot(postingId, ApplicationStatus.PENDING, applicationId);

        application.setStatus(ApplicationStatus.ACCEPTED);
        
        posting.setStatus(PostingStatus.FILLED);
        remainingPendingApplications.forEach(remaining -> remaining.setStatus(ApplicationStatus.DECLINED));
        applicationRepository.saveAll(remainingPendingApplications);

        Application saved = applicationRepository.save(application);
        // US-22 AC1: the applicant hears they were accepted.
        notifyOutcome(saved, posting, APPLICATION_ACCEPTED, "accepted");
        // US-22 AC2: the posting went to someone else, so the others still waiting were not selected.
        remainingPendingApplications.forEach(other ->
                notifyOutcome(other, posting, APPLICATION_NOT_SELECTED, "not selected"));
        return toDto(saved);
    }

    public ApplicationDto declineApplication(Long applicationId, Long posterId) {
        Long postingId = applicationRepository.findPostingIdById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        Posting posting = postingRepository.findByIdForUpdate(postingId)
                .orElseThrow(() -> new PostingNotFoundException(postingId));

        if (!posting.getPoster().getId().equals(posterId)) {
            throw new UnauthorizedPostingAccessException();
        }

        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        if (application.getStatus() != ApplicationStatus.PENDING) {
            throw new ApplicationNotPendingException(applicationId);
        }

        application.setStatus(ApplicationStatus.DECLINED);
        Application saved = applicationRepository.save(application);
        // US-22 AC2: the applicant hears they were not selected.
        notifyOutcome(saved, posting, APPLICATION_NOT_SELECTED, "not selected");
        return toDto(saved);
    }

    public ApplicationDto completeProject(Long applicationId, Long posterId) {
        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        if (!application.getPosting().getPoster().getId().equals(posterId)) {
            throw new UnauthorizedPostingAccessException();
        }
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new ApplicationNotAcceptedException(applicationId);
        }

        application.markCompleted();
        return toDto(applicationRepository.save(application));
    }

    /** US-22: tells the applicant how the poster decided, linking to the posting. */
    private void notifyOutcome(Application application, Posting posting, String type, String outcome) {
        notificationService.createNotification(
                application.getApplicant(),
                type,
                "You were " + outcome + " for \"" + posting.getTitle() + "\"",
                posting.getId());
    }

    private ApplicationDto toDto(Application application) {
        return toDto(application, false);
    }

    private ApplicationDto toDto(Application application, boolean showPosterContact) {
        User applicant = application.getApplicant();
        User poster = application.getPosting().getPoster();
        Profile profile = profileRepository.findByUserId(applicant.getId()).orElse(null);
        String department = profile == null || profile.getDepartment() == null
                ? "Student"
                : profile.getDepartment();
        String bio = profile == null ? null : profile.getBio();
        List<TagDto> interests = tagService.interestsOf(applicant.getId());
        boolean accepted = application.getStatus() == ApplicationStatus.ACCEPTED;

        return new ApplicationDto(
                application.getId(),
                application.getPosting().getId(),
                application.getPosting().getTitle(),
                applicant.getId(),
                applicant.getName(),
                accepted ? applicant.getEmail() : null,
                department,
                bio,
                interests,
                application.getMessage(),
                application.getStatus().name(),
                showPosterContact ? poster.getName() : null,
                showPosterContact ? poster.getEmail() : null,
                application.getCreatedAt(),
                application.getCompletedAt());
    }
}

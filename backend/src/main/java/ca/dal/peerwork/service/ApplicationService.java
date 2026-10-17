package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.dto.ApplicationDto;
import ca.dal.peerwork.application.dto.ApplyPostingRequest;
import ca.dal.peerwork.exception.DomainExceptions.AlreadyAppliedException;
import ca.dal.peerwork.exception.DomainExceptions.CannotApplyToOwnPostingException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.PostingNotOpenException;
import ca.dal.peerwork.exception.DomainExceptions.UnauthorizedPostingAccessException;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.posting.PostingRepository;
import ca.dal.peerwork.posting.PostingStatus;
import ca.dal.peerwork.profile.Profile;
import ca.dal.peerwork.profile.ProfileRepository;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final PostingRepository postingRepository;
    private final UserRepository userRepository;
    private final ProfileRepository profileRepository;
    private final NotificationService notificationService;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            PostingRepository postingRepository,
            UserRepository userRepository,
            ProfileRepository profileRepository,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.postingRepository = postingRepository;
        this.userRepository = userRepository;
        this.profileRepository = profileRepository;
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

        // Notify posting owner
        notificationService.createNotification(
                posting.getPoster(),
                "NEW_APPLICATION",
                applicant.getName() + " applied to your posting: \"" + posting.getTitle() + "\"",
                posting.getId());

        String department = profileRepository.findByUserId(applicantId)
                .map(Profile::getDepartment)
                .orElse("Student");

        return new ApplicationDto(
                saved.getId(),
                posting.getId(),
                posting.getTitle(),
                applicant.getId(),
                applicant.getName(),
                applicant.getEmail(),
                department,
                saved.getMessage(),
                saved.getStatus().name(),
                saved.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<ApplicationDto> getUserApplications(Long applicantId) {
        return applicationRepository.findByApplicantId(applicantId).stream()
                .map(a -> {
                    String dept = profileRepository.findByUserId(a.getApplicant().getId())
                            .map(Profile::getDepartment)
                            .orElse("Student");
                    return new ApplicationDto(
                            a.getId(),
                            a.getPosting().getId(),
                            a.getPosting().getTitle(),
                            a.getApplicant().getId(),
                            a.getApplicant().getName(),
                            a.getApplicant().getEmail(),
                            dept,
                            a.getMessage(),
                            a.getStatus().name(),
                            a.getCreatedAt());
                })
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
                .map(a -> {
                    String dept = profileRepository.findByUserId(a.getApplicant().getId())
                            .map(Profile::getDepartment)
                            .orElse("Student");
                    return new ApplicationDto(
                            a.getId(),
                            a.getPosting().getId(),
                            a.getPosting().getTitle(),
                            a.getApplicant().getId(),
                            a.getApplicant().getName(),
                            a.getApplicant().getEmail(),
                            dept,
                            a.getMessage(),
                            a.getStatus().name(),
                            a.getCreatedAt());
                })
                .toList();
    }
}

package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.BookingConflictException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNeedsAcceptedApplicationException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotConfirmedException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.MilestoneConflictException;
import ca.dal.peerwork.exception.DomainExceptions.MilestoneNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ProjectAccessDeniedException;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.project.Milestone;
import ca.dal.peerwork.project.MilestoneRepository;
import ca.dal.peerwork.project.MilestoneStatus;
import ca.dal.peerwork.project.dto.BookingDto;
import ca.dal.peerwork.project.dto.MilestoneDto;
import ca.dal.peerwork.project.dto.MilestoneRequest;
import ca.dal.peerwork.project.dto.ProjectDto;
import ca.dal.peerwork.project.dto.ProposeBookingRequest;
import ca.dal.peerwork.user.User;
import java.util.EnumSet;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The project a poster shares with the applicant they accepted: its booking (US-32), the
 * milestones the confirmed booking is broken into (US-33), and marking them done (US-34).
 */
@Service
@Transactional
public class ProjectService {

    static final String BOOKING_PROPOSED = "BOOKING_PROPOSED";
    static final String BOOKING_DECLINED = "BOOKING_DECLINED";
    static final String MILESTONE_DONE = "MILESTONE_DONE";
    static final String MILESTONE_CONFIRMED = "MILESTONE_CONFIRMED";
    static final String MILESTONE_SENT_BACK = "MILESTONE_SENT_BACK";

    private static final EnumSet<BookingStatus> LIVE = EnumSet.of(BookingStatus.PROPOSED, BookingStatus.CONFIRMED);

    private final ApplicationRepository applicationRepository;
    private final BookingRepository bookingRepository;
    private final MilestoneRepository milestoneRepository;
    private final NotificationService notificationService;

    public ProjectService(
            ApplicationRepository applicationRepository,
            BookingRepository bookingRepository,
            MilestoneRepository milestoneRepository,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.bookingRepository = bookingRepository;
        this.milestoneRepository = milestoneRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(Long applicationId, Long userId) {
        Application application = requireProjectMember(applicationId, userId);
        Booking booking = latestBooking(applicationId);
        List<MilestoneDto> milestones = booking != null && booking.getStatus() == BookingStatus.CONFIRMED
                ? milestoneRepository.findByBookingIdOrderByDueDateAscIdAsc(booking.getId()).stream()
                        .map(ProjectService::toDto)
                        .toList()
                : List.of();
        return new ProjectDto(
                application.getId(),
                application.getPosting().getId(),
                application.getPosting().getTitle(),
                poster(application).getName(),
                application.getApplicant().getName(),
                isPoster(application, userId) ? "POSTER" : "APPLICANT",
                projectStatus(booking),
                booking == null ? null : toDto(booking),
                milestones);
    }

    // US-32: bookings

    /** AC1: only the poster, only once they accepted this applicant, one live booking at a time. */
    public BookingDto proposeBooking(Long applicationId, ProposeBookingRequest request, Long posterId) {
        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        if (!isPoster(application, posterId)) {
            throw new ProjectAccessDeniedException();
        }
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new BookingNeedsAcceptedApplicationException();
        }
        if (bookingRepository.existsByApplicationIdAndStatusIn(applicationId, LIVE)) {
            throw new BookingConflictException(
                    "This project already has a booking that is waiting for an answer or confirmed.");
        }
        Booking booking = bookingRepository.save(
                new Booking(application, request.scope().trim(), request.dueDate(), request.amount()));
        notificationService.createNotification(
                application.getApplicant(),
                BOOKING_PROPOSED,
                poster(application).getName() + " sent you a booking to confirm for \""
                        + application.getPosting().getTitle() + "\"",
                applicationId);
        return toDto(booking);
    }

    /** AC2: the accepted applicant confirms; the project is then in progress. */
    public BookingDto confirmBooking(Long bookingId, Long applicantId) {
        Booking booking = proposedBookingFor(bookingId, applicantId);
        booking.setStatus(BookingStatus.CONFIRMED);
        return toDto(booking);
    }

    /** AC3: the accepted applicant declines; the poster hears and can send a new one. */
    public BookingDto declineBooking(Long bookingId, Long applicantId) {
        Booking booking = proposedBookingFor(bookingId, applicantId);
        booking.setStatus(BookingStatus.DECLINED);
        Application application = booking.getApplication();
        notificationService.createNotification(
                poster(application),
                BOOKING_DECLINED,
                application.getApplicant().getName() + " declined the booking for \""
                        + application.getPosting().getTitle() + "\"",
                application.getId());
        return toDto(booking);
    }

    // US-33: milestones

    /** AC1: either of them adds a milestone once the booking is confirmed; it starts as to do. */
    public MilestoneDto addMilestone(Long applicationId, MilestoneRequest request, Long userId) {
        requireProjectMember(applicationId, userId);
        Booking booking = latestBooking(applicationId);
        if (booking == null || booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BookingNotConfirmedException();
        }
        Milestone milestone = milestoneRepository.save(
                new Milestone(booking, request.title().trim(), request.dueDate()));
        return toDto(milestone);
    }

    /** AC3: either of them edits a milestone that is not complete. */
    public MilestoneDto updateMilestone(Long milestoneId, MilestoneRequest request, Long userId) {
        Milestone milestone = changeableMilestone(milestoneId, userId);
        milestone.setTitle(request.title().trim());
        milestone.setDueDate(request.dueDate());
        return toDto(milestone);
    }

    /** AC3: either of them removes a milestone that is not complete. */
    public void deleteMilestone(Long milestoneId, Long userId) {
        milestoneRepository.delete(changeableMilestone(milestoneId, userId));
    }

    // US-34: marking a milestone done

    /** AC1/AC2: only the accepted applicant marks a to-do milestone done; the poster is told to check it. */
    public MilestoneDto markMilestoneDone(Long milestoneId, Long userId) {
        Milestone milestone = milestoneRepository.findByIdForUpdate(milestoneId)
                .orElseThrow(() -> new MilestoneNotFoundException(milestoneId));
        Application application = milestone.getBooking().getApplication();
        requireMember(application, userId);
        if (!isApplicant(application, userId)) {
            throw new ProjectAccessDeniedException();
        }
        if (milestone.getStatus() != MilestoneStatus.TO_DO) {
            throw new MilestoneConflictException("This milestone is already marked done.");
        }
        milestone.setStatus(MilestoneStatus.AWAITING_CONFIRMATION);
        milestone.setSendBackNote(null);
        notificationService.createNotification(
                poster(application),
                MILESTONE_DONE,
                application.getApplicant().getName() + " marked \"" + milestone.getTitle()
                        + "\" done. It is ready for you to check.",
                application.getId());
        return toDto(milestone);
    }

    // US-35: the poster confirms or sends back a finished milestone

    /** AC1/AC3: only the poster confirms an awaiting milestone; it is complete and the applicant hears. */
    public MilestoneDto confirmMilestone(Long milestoneId, Long userId) {
        Milestone milestone = awaitingMilestoneForPoster(milestoneId, userId);
        milestone.setStatus(MilestoneStatus.COMPLETE);
        Application application = milestone.getBooking().getApplication();
        notificationService.createNotification(
                application.getApplicant(),
                MILESTONE_CONFIRMED,
                poster(application).getName() + " confirmed \"" + milestone.getTitle() + "\" as complete.",
                application.getId());
        return toDto(milestone);
    }

    /** AC2/AC3: only the poster sends an awaiting milestone back to do, with a note the applicant reads. */
    public MilestoneDto sendBackMilestone(Long milestoneId, String note, Long userId) {
        Milestone milestone = awaitingMilestoneForPoster(milestoneId, userId);
        String trimmed = note.trim();
        milestone.setStatus(MilestoneStatus.TO_DO);
        milestone.setSendBackNote(trimmed);
        Application application = milestone.getBooking().getApplication();
        notificationService.createNotification(
                application.getApplicant(),
                MILESTONE_SENT_BACK,
                poster(application).getName() + " sent \"" + milestone.getTitle() + "\" back: " + trimmed,
                application.getId());
        return toDto(milestone);
    }

    private Milestone awaitingMilestoneForPoster(Long milestoneId, Long userId) {
        Milestone milestone = milestoneRepository.findByIdForUpdate(milestoneId)
                .orElseThrow(() -> new MilestoneNotFoundException(milestoneId));
        Application application = milestone.getBooking().getApplication();
        requireMember(application, userId);
        if (!isPoster(application, userId)) {
            throw new ProjectAccessDeniedException();
        }
        if (milestone.getStatus() != MilestoneStatus.AWAITING_CONFIRMATION) {
            throw new MilestoneConflictException("Only a milestone that is awaiting confirmation can be checked.");
        }
        return milestone;
    }

    /** Locks the row, so an edit or removal cannot slip in while it is being marked done. */
    private Milestone changeableMilestone(Long milestoneId, Long userId) {
        Milestone milestone = milestoneRepository.findByIdForUpdate(milestoneId)
                .orElseThrow(() -> new MilestoneNotFoundException(milestoneId));
        requireMember(milestone.getBooking().getApplication(), userId);
        if (milestone.getStatus() != MilestoneStatus.TO_DO) {
            throw new MilestoneConflictException("Only a milestone that is still to do can be changed.");
        }
        return milestone;
    }

    // Who is on the project

    /** The application, if the user is its poster or its accepted applicant. */
    Application requireProjectMember(Long applicationId, Long userId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        requireMember(application, userId);
        return application;
    }

    private void requireMember(Application application, Long userId) {
        boolean member = isPoster(application, userId) || isApplicant(application, userId);
        if (!member || application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new ProjectAccessDeniedException();
        }
    }

    boolean isApplicant(Application application, Long userId) {
        return userId != null && userId.equals(application.getApplicant().getId());
    }

    private boolean isPoster(Application application, Long userId) {
        return userId != null && userId.equals(poster(application).getId());
    }

    private Booking latestBooking(Long applicationId) {
        return bookingRepository.findFirstByApplicationIdOrderByIdDesc(applicationId).orElse(null);
    }

    private Booking proposedBookingFor(Long bookingId, Long applicantId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
        if (!isApplicant(booking.getApplication(), applicantId)) {
            throw new ProjectAccessDeniedException();
        }
        if (booking.getStatus() != BookingStatus.PROPOSED) {
            throw new BookingConflictException("This booking has already been answered.");
        }
        return booking;
    }

    static User poster(Application application) {
        return application.getPosting().getPoster();
    }

    private static String projectStatus(Booking booking) {
        if (booking == null) {
            return "AWAITING_BOOKING";
        }
        return switch (booking.getStatus()) {
            case CONFIRMED -> "IN_PROGRESS";
            case PROPOSED -> "BOOKING_PROPOSED";
            case DECLINED -> "AWAITING_BOOKING";
        };
    }

    private static BookingDto toDto(Booking booking) {
        return new BookingDto(
                booking.getId(),
                booking.getScope(),
                booking.getDueDate(),
                booking.getAmount(),
                booking.getStatus().name(),
                booking.getCreatedAt());
    }

    static MilestoneDto toDto(Milestone milestone) {
        return new MilestoneDto(
                milestone.getId(),
                milestone.getTitle(),
                milestone.getDueDate(),
                milestone.getStatus().name(),
                milestone.getSendBackNote());
    }
}

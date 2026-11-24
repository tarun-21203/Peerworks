package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.BookingConflictException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNeedsAcceptedApplicationException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotConfirmedException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.DisputeConflictException;
import ca.dal.peerwork.exception.DomainExceptions.MilestoneConflictException;
import ca.dal.peerwork.exception.DomainExceptions.MilestoneNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ProjectAccessDeniedException;
import ca.dal.peerwork.payment.Payment;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PaymentStatus;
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
import ca.dal.peerwork.project.dto.RaiseDisputeRequest;
import ca.dal.peerwork.project.dto.RespondDisputeRequest;
import ca.dal.peerwork.user.User;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The project a poster shares with the applicant they accepted: its booking (US-32), the
 * milestones the confirmed booking is broken into (US-33), and marking them done (US-34).
 * A confirmed booking can also go into dispute over its held payment (US-42).
 */
@Service
@Transactional
public class ProjectService {

    static final String BOOKING_PROPOSED = "BOOKING_PROPOSED";
    static final String BOOKING_DECLINED = "BOOKING_DECLINED";
    static final String MILESTONE_DONE = "MILESTONE_DONE";
    static final String MILESTONE_CONFIRMED = "MILESTONE_CONFIRMED";
    static final String MILESTONE_SENT_BACK = "MILESTONE_SENT_BACK";
    static final String DISPUTE_RAISED = "DISPUTE_RAISED";
    static final String DISPUTE_RESPONDED = "DISPUTE_RESPONDED";

    private static final String DISPUTE_RAISED_MESSAGE =
            "%s raised a dispute about \"%s\". The payment stays held until an administrator decides.";
    private static final String DISPUTE_RESPONDED_MESSAGE =
            "%s added their account to the dispute about \"%s\".";

    private static final EnumSet<BookingStatus> LIVE =
            EnumSet.of(BookingStatus.PROPOSED, BookingStatus.CONFIRMED, BookingStatus.IN_DISPUTE);

    /** Milestones are listed while the booking is confirmed or in dispute. */
    private static final EnumSet<BookingStatus> MILESTONES_VISIBLE =
            EnumSet.of(BookingStatus.CONFIRMED, BookingStatus.IN_DISPUTE);

    private final ApplicationRepository applicationRepository;
    private final BookingRepository bookingRepository;
    private final MilestoneRepository milestoneRepository;
    private final PaymentRepository paymentRepository;
    private final NotificationService notificationService;

    public ProjectService(
            ApplicationRepository applicationRepository,
            BookingRepository bookingRepository,
            MilestoneRepository milestoneRepository,
            PaymentRepository paymentRepository,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.bookingRepository = bookingRepository;
        this.milestoneRepository = milestoneRepository;
        this.paymentRepository = paymentRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(Long applicationId, Long userId) {
        Application application = requireProjectMember(applicationId, userId);
        Booking booking = latestBooking(applicationId);
        List<MilestoneDto> milestones = milestonesFor(booking);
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

    /** The milestones stay visible while the booking is confirmed or in dispute. */
    private List<MilestoneDto> milestonesFor(Booking booking) {
        if (booking == null || !MILESTONES_VISIBLE.contains(booking.getStatus())) {
            return List.of();
        }
        List<Milestone> milestones =
                milestoneRepository.findByBookingIdOrderByDueDateAscIdAsc(booking.getId());
        return milestones.stream().map(ProjectService::toDto).toList();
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

    // US-42: a dispute about a held payment

    /**
     * AC1: either party raises a dispute on a confirmed booking with a held payment. The project
     * becomes in dispute and the other party is told; the payment stays held. Raising a second
     * dispute returns the disputed booking, like pay's double-pay: one dispute, one notification.
     */
    public BookingDto raiseDispute(Long bookingId, RaiseDisputeRequest request, Long userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
        Application application = booking.getApplication();
        requireMember(application, userId);
        if (booking.getStatus() == BookingStatus.IN_DISPUTE) {
            return toDto(booking);
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new DisputeConflictException("A dispute can only be raised on a confirmed booking.");
        }
        boolean held = hasHeldPayment(application.getId());
        if (!held) {
            throw new DisputeConflictException("A dispute can only be raised on a held payment.");
        }
        booking.setStatus(BookingStatus.IN_DISPUTE);
        booking.setDisputeRaisedBy(userId);
        booking.setDisputeReason(request.reason().trim());
        booking.setDisputeRaisedAt(Instant.now());
        Booking disputed = bookingRepository.save(booking);
        User other = isPoster(application, userId) ? application.getApplicant() : poster(application);
        String message = String.format(
                DISPUTE_RAISED_MESSAGE, actorName(application, userId), titleOf(application));
        notificationService.createNotification(other, DISPUTE_RAISED, message, application.getId());
        return toDto(disputed);
    }

    /**
     * AC2: the other side adds their own account to an open dispute, and the side that raised it
     * is told. Only the other side can respond, and only once.
     */
    public BookingDto respondToDispute(Long bookingId, RespondDisputeRequest request, Long userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
        Application application = booking.getApplication();
        requireMember(application, userId);
        if (booking.getStatus() != BookingStatus.IN_DISPUTE) {
            throw new DisputeConflictException("There is no open dispute on this booking.");
        }
        if (userId != null && userId.equals(booking.getDisputeRaisedBy())) {
            throw new DisputeConflictException("Only the other side can add their account to a dispute.");
        }
        if (booking.getDisputeResponse() != null) {
            throw new DisputeConflictException("An account has already been added to this dispute.");
        }
        booking.setDisputeResponse(request.response().trim());
        booking.setDisputeRespondedBy(userId);
        booking.setDisputeRespondedAt(Instant.now());
        Booking answered = bookingRepository.save(booking);
        User raiser = userById(application, booking.getDisputeRaisedBy());
        String message = String.format(
                DISPUTE_RESPONDED_MESSAGE, actorName(application, userId), titleOf(application));
        notificationService.createNotification(raiser, DISPUTE_RESPONDED, message, application.getId());
        return toDto(answered);
    }

    /**
     * US-42 AC3: completing the project and cancelling the booking are not allowed while a
     * dispute is open. Those actions live in US-36 and US-38, so both call this guard before
     * they act; releasing the payment is blocked in PaymentService.complete instead.
     */
    public static void requireNotDisputed(Booking booking) {
        if (booking.getStatus() == BookingStatus.IN_DISPUTE) {
            throw new DisputeConflictException(
                    "This project is in dispute. Nothing can change until an administrator decides.");
        }
    }

    /** US-42 AC1: the payment of the application must be held before it can be disputed. */
    private boolean hasHeldPayment(Long applicationId) {
        Optional<Payment> payment = paymentRepository.findByApplicationId(applicationId);
        return payment.isPresent() && payment.get().getStatus() == PaymentStatus.HELD;
    }

    private String actorName(Application application, Long userId) {
        return isApplicant(application, userId)
                ? application.getApplicant().getName()
                : poster(application).getName();
    }

    private static String titleOf(Application application) {
        return application.getPosting().getTitle();
    }

    private User userById(Application application, Long userId) {
        return isApplicant(application, userId) ? application.getApplicant() : poster(application);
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
            case IN_DISPUTE -> "IN_DISPUTE";
        };
    }

    private static BookingDto toDto(Booking booking) {
        Application application = booking.getApplication();
        return new BookingDto(
                booking.getId(),
                booking.getScope(),
                booking.getDueDate(),
                booking.getAmount(),
                booking.getStatus().name(),
                booking.getCreatedAt(),
                booking.getDisputeReason(),
                roleOf(application, booking.getDisputeRaisedBy()),
                booking.getDisputeRaisedAt(),
                booking.getDisputeResponse(),
                roleOf(application, booking.getDisputeRespondedBy()),
                booking.getDisputeRespondedAt());
    }

    /** The side of the project a user id belongs to, or null when no one is recorded. */
    private static String roleOf(Application application, Long userId) {
        if (userId == null) {
            return null;
        }
        return userId.equals(application.getApplicant().getId()) ? "APPLICANT" : "POSTER";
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

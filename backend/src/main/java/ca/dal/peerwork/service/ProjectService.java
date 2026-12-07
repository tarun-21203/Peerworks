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
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.project.Milestone;
import ca.dal.peerwork.project.MilestoneRepository;
import ca.dal.peerwork.project.MilestoneStatus;
import ca.dal.peerwork.project.dto.BookingDto;
import ca.dal.peerwork.project.dto.CancellationDto;
import ca.dal.peerwork.project.dto.MilestoneDto;
import ca.dal.peerwork.project.dto.MilestoneRequest;
import ca.dal.peerwork.project.dto.ProjectDto;
import ca.dal.peerwork.project.dto.ProjectSummaryDto;
import ca.dal.peerwork.project.dto.ProposeBookingRequest;
import ca.dal.peerwork.project.dto.RaiseDisputeRequest;
import ca.dal.peerwork.project.dto.RespondDisputeRequest;
import ca.dal.peerwork.user.User;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The project a poster shares with the applicant they accepted: its booking (US-32), the
 * milestones the confirmed booking is broken into (US-33), marking them done (US-34),
 * cancelling it by agreement (US-38), and the list of a student's projects (US-37). A confirmed
 * booking can also go into dispute over its held payment (US-42).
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
    static final String CANCELLATION_REQUESTED = "CANCELLATION_REQUESTED";
    static final String CANCELLATION_DECLINED = "CANCELLATION_DECLINED";
    static final String PROJECT_CANCELLED = "PROJECT_CANCELLED";
    static final String PROJECT_COMPLETED = "PROJECT_COMPLETED";

    private static final String BOOKING_LIVE_MESSAGE =
            "This project already has a booking that is waiting for an answer, confirmed or closed.";
    private static final String BOOKING_PROPOSED_MESSAGE = "%s sent you a booking to confirm for \"%s\"";
    private static final String BOOKING_DECLINED_MESSAGE = "%s declined the booking for \"%s\"";

    private static final String MILESTONE_DONE_MESSAGE = "%s marked \"%s\" done. It is ready for you to check.";

    private static final String MILESTONE_CONFIRMED_MESSAGE = "%s confirmed \"%s\" as complete.";
    private static final String MILESTONE_SENT_BACK_MESSAGE = "%s sent \"%s\" back: %s";

    private static final String CLOSED_PROJECT_MESSAGE =
            "This project is closed, so its milestones can no longer change.";

    private static final String DISPUTE_RAISED_MESSAGE =
            "%s raised a dispute about \"%s\". The payment stays held until an administrator decides.";
    private static final String DISPUTE_RESPONDED_MESSAGE =
            "%s added their account to the dispute about \"%s\".";

    private static final String NOT_IN_PROGRESS_MESSAGE = "Only a project that is in progress can be completed.";
    private static final String CANCEL_WAITING_MESSAGE =
            "A request to cancel this project is waiting for an answer, so it cannot be completed yet.";
    private static final String OPEN_MILESTONES_MESSAGE = "These milestones are not complete yet: %s.";
    private static final String PROJECT_COMPLETED_MESSAGE = "%s marked \"%s\" complete.";
    private static final String ALREADY_WAITING_MESSAGE =
            "A request to cancel this project is already waiting for an answer.";
    private static final String ALREADY_RELEASED_MESSAGE =
            "The payment for this project has already been released, so it can no longer be cancelled.";
    private static final String CANCEL_REQUESTED_MESSAGE =
            "%s asked to cancel \"%s\". Open the project to agree or keep it going.";
    private static final String PROJECT_CANCELLED_MESSAGE =
            "%s agreed to cancel \"%s\". Any payment held for it is refunded to the poster.";
    private static final String CANCELLATION_DECLINED_MESSAGE =
            "%s wants to keep \"%s\" going, so it was not cancelled.";

    /** How a project, a cancellation or a dispute names the side of the viewer or requester. */
    private static final String ROLE_POSTER = "POSTER";
    private static final String ROLE_APPLICANT = "APPLICANT";

    /** A booking that is waiting, under way or finished: no new one can be sent while one exists. */
    private static final Set<BookingStatus> LIVE = EnumSet.of(
            BookingStatus.PROPOSED,
            BookingStatus.CONFIRMED,
            BookingStatus.IN_DISPUTE,
            BookingStatus.COMPLETED,
            BookingStatus.CANCELLED);

    /** A booking that went ahead keeps its milestones on show: under way, disputed or finished. */
    private static final Set<BookingStatus> MILESTONES_VISIBLE = EnumSet.of(
            BookingStatus.CONFIRMED,
            BookingStatus.IN_DISPUTE,
            BookingStatus.COMPLETED,
            BookingStatus.CANCELLED);

    private final ApplicationRepository applicationRepository;
    private final BookingRepository bookingRepository;
    private final MilestoneRepository milestoneRepository;
    private final PaymentRepository paymentRepository;
    private final NotificationService notificationService;
    private final PaymentService paymentService;

    public ProjectService(
            ApplicationRepository applicationRepository,
            BookingRepository bookingRepository,
            MilestoneRepository milestoneRepository,
            PaymentRepository paymentRepository,
            NotificationService notificationService,
            PaymentService paymentService) {
        this.applicationRepository = applicationRepository;
        this.bookingRepository = bookingRepository;
        this.milestoneRepository = milestoneRepository;
        this.paymentRepository = paymentRepository;
        this.notificationService = notificationService;
        this.paymentService = paymentService;
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(Long applicationId, Long userId) {
        return projectOf(requireProjectMember(applicationId, userId), userId);
    }

    // US-37: my projects

    /** Bookings that went ahead: their project is under way or finished. */
    private static final Set<BookingStatus> WENT_AHEAD =
            EnumSet.of(BookingStatus.CONFIRMED, BookingStatus.IN_DISPUTE, BookingStatus.COMPLETED,
                    BookingStatus.CANCELLED);

    /** Open projects: the soonest due first. */
    private static final Comparator<ProjectSummaryDto> SOONEST_DUE_FIRST =
            Comparator.comparing(ProjectSummaryDto::nextDueDate).thenComparing(ProjectSummaryDto::applicationId);

    /** Closed projects: the latest due date first. */
    private static final Comparator<Booking> LATEST_DUE_FIRST = Comparator.comparing(Booking::getDueDate).reversed();

    /** Milestones still to be finished; the soonest one is what is due next. */
    private static final Set<MilestoneStatus> OPEN_MILESTONES =
            EnumSet.of(MilestoneStatus.TO_DO, MilestoneStatus.AWAITING_CONFIRMATION);

    /**
     * AC1: every project with a confirmed booking, as poster or applicant. Open projects (in
     * progress or in dispute) come first, the soonest due first; closed ones follow, the latest
     * due date first.
     */
    @Transactional(readOnly = true)
    public List<ProjectSummaryDto> listMyProjects(Long userId) {
        List<Booking> bookings = bookingRepository.findLatestForMember(userId, WENT_AHEAD);
        Map<Boolean, List<Booking>> byClosed =
                bookings.stream().collect(Collectors.partitioningBy(ProjectService::isClosed));
        Stream<ProjectSummaryDto> open = summaries(byClosed.get(false), userId).sorted(SOONEST_DUE_FIRST);
        List<Booking> closedBookings = new ArrayList<>(byClosed.get(true));
        closedBookings.sort(LATEST_DUE_FIRST);
        return Stream.concat(open, summaries(closedBookings, userId)).toList();
    }

    private Stream<ProjectSummaryDto> summaries(List<Booking> bookings, Long userId) {
        return bookings.stream().map(booking -> summaryOf(booking, userId));
    }

    private ProjectSummaryDto summaryOf(Booking booking, Long userId) {
        Application application = booking.getApplication();
        boolean viewerIsPoster = isPoster(application, userId);
        User other = otherPerson(application, userId);
        Posting posting = application.getPosting();
        return new ProjectSummaryDto(
                application.getId(),
                posting.getId(),
                posting.getTitle(),
                viewerIsPoster ? ROLE_POSTER : ROLE_APPLICANT,
                other.getName(),
                projectStatus(booking),
                nextDueDate(booking));
    }

    /** The soonest open milestone, otherwise the booking's due date; nothing once it is closed. */
    private LocalDate nextDueDate(Booking booking) {
        if (isClosed(booking.getStatus())) {
            return null;
        }
        Optional<LocalDate> soonestOpen = openMilestones(booking).stream().map(Milestone::getDueDate).findFirst();
        return soonestOpen.orElse(booking.getDueDate());
    }

    private ProjectDto projectOf(Application application, Long userId) {
        Booking booking = latestBooking(application.getId());
        List<MilestoneDto> milestones = milestonesFor(booking);
        Posting posting = application.getPosting();
        User poster = poster(application);
        User applicant = application.getApplicant();
        return new ProjectDto(
                application.getId(),
                posting.getId(),
                posting.getTitle(),
                poster.getName(),
                applicant.getName(),
                isPoster(application, userId) ? ROLE_POSTER : ROLE_APPLICANT,
                projectStatus(booking),
                booking == null ? null : toDto(booking),
                milestones,
                cancellationOf(booking, application));
    }

    /** The booking's milestones not yet complete, the soonest due first. */
    private List<Milestone> openMilestones(Booking booking) {
        List<Milestone> milestones = milestoneRepository.findByBookingIdOrderByDueDateAscIdAsc(booking.getId());
        return milestones.stream().filter(milestone -> OPEN_MILESTONES.contains(milestone.getStatus())).toList();
    }

    /** The milestones stay visible once the booking went ahead (MILESTONES_VISIBLE). */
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
        Application application = lockedApplication(applicationId);
        if (!isPoster(application, posterId)) {
            throw new ProjectAccessDeniedException();
        }
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new BookingNeedsAcceptedApplicationException();
        }
        if (bookingRepository.existsByApplicationIdAndStatusIn(applicationId, LIVE)) {
            throw new BookingConflictException(BOOKING_LIVE_MESSAGE);
        }
        String scope = request.scope().trim();
        Booking proposed = new Booking(application, scope, request.dueDate(), request.amount());
        Booking booking = bookingRepository.save(proposed);
        String name = actorName(application, posterId);
        String message = String.format(BOOKING_PROPOSED_MESSAGE, name, titleOf(application));
        notifyOther(application, posterId, BOOKING_PROPOSED, message);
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
        String name = actorName(application, applicantId);
        String message = String.format(BOOKING_DECLINED_MESSAGE, name, titleOf(application));
        notifyOther(application, applicantId, BOOKING_DECLINED, message);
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
        if (booking != null && isClosed(booking.getStatus())) {
            throw new MilestoneConflictException(CLOSED_PROJECT_MESSAGE);
        }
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
        Milestone milestone = lockedMilestone(milestoneId);
        Application application = applicationOf(milestone);
        requireMember(application, userId);
        if (!isApplicant(application, userId)) {
            throw new ProjectAccessDeniedException();
        }
        requireOpenProject(milestone);
        if (milestone.getStatus() != MilestoneStatus.TO_DO) {
            throw new MilestoneConflictException("This milestone is already marked done.");
        }
        milestone.setStatus(MilestoneStatus.AWAITING_CONFIRMATION);
        milestone.setSendBackNote(null);
        String name = actorName(application, userId);
        String message = String.format(MILESTONE_DONE_MESSAGE, name, milestone.getTitle());
        notifyOther(application, userId, MILESTONE_DONE, message);
        return toDto(milestone);
    }

    // US-35: the poster confirms or sends back a finished milestone

    /** AC1/AC3: only the poster confirms an awaiting milestone; it is complete and the applicant hears. */
    public MilestoneDto confirmMilestone(Long milestoneId, Long userId) {
        Milestone milestone = awaitingMilestoneForPoster(milestoneId, userId);
        milestone.setStatus(MilestoneStatus.COMPLETE);
        Application application = applicationOf(milestone);
        String name = actorName(application, userId);
        String message = String.format(MILESTONE_CONFIRMED_MESSAGE, name, milestone.getTitle());
        notifyOther(application, userId, MILESTONE_CONFIRMED, message);
        return toDto(milestone);
    }

    /** AC2/AC3: only the poster sends an awaiting milestone back to do, with a note the applicant reads. */
    public MilestoneDto sendBackMilestone(Long milestoneId, String note, Long userId) {
        Milestone milestone = awaitingMilestoneForPoster(milestoneId, userId);
        String trimmed = note.trim();
        milestone.setStatus(MilestoneStatus.TO_DO);
        milestone.setSendBackNote(trimmed);
        Application application = applicationOf(milestone);
        String name = actorName(application, userId);
        String message = String.format(MILESTONE_SENT_BACK_MESSAGE, name, milestone.getTitle(), trimmed);
        notifyOther(application, userId, MILESTONE_SENT_BACK, message);
        return toDto(milestone);
    }

    private Milestone awaitingMilestoneForPoster(Long milestoneId, Long userId) {
        Milestone milestone = lockedMilestone(milestoneId);
        Application application = applicationOf(milestone);
        requireMember(application, userId);
        if (!isPoster(application, userId)) {
            throw new ProjectAccessDeniedException();
        }
        requireOpenProject(milestone);
        if (milestone.getStatus() != MilestoneStatus.AWAITING_CONFIRMATION) {
            throw new MilestoneConflictException("Only a milestone that is awaiting confirmation can be checked.");
        }
        return milestone;
    }

    /** Locks the row, so an edit or removal cannot slip in while it is being marked done. */
    private Milestone changeableMilestone(Long milestoneId, Long userId) {
        Milestone milestone = lockedMilestone(milestoneId);
        requireMember(applicationOf(milestone), userId);
        requireOpenProject(milestone);
        if (milestone.getStatus() != MilestoneStatus.TO_DO) {
            throw new MilestoneConflictException("Only a milestone that is still to do can be changed.");
        }
        return milestone;
    }

    /** The milestone row, locked until the transaction ends. */
    private Milestone lockedMilestone(Long milestoneId) {
        Optional<Milestone> found = milestoneRepository.findByIdForUpdate(milestoneId);
        return found.orElseThrow(() -> new MilestoneNotFoundException(milestoneId));
    }

    /** The application of the project the milestone belongs to. */
    private static Application applicationOf(Milestone milestone) {
        Booking booking = milestone.getBooking();
        return booking.getApplication();
    }

    /** A completed or cancelled project's milestones stay as they were. */
    private static void requireOpenProject(Milestone milestone) {
        Booking booking = milestone.getBooking();
        if (isClosed(booking.getStatus())) {
            throw new MilestoneConflictException(CLOSED_PROJECT_MESSAGE);
        }
    }

    private static boolean isClosed(Booking booking) {
        return isClosed(booking.getStatus());
    }

    /** A completed or cancelled project is closed; one in progress or in dispute is still open. */
    private static boolean isClosed(BookingStatus status) {
        return status == BookingStatus.COMPLETED || status == BookingStatus.CANCELLED;
    }

    /** A booking the applicant confirmed that is not closed or in dispute. */
    private static boolean isInProgress(Booking booking) {
        return booking != null && booking.getStatus() == BookingStatus.CONFIRMED;
    }

    // US-36: completing a project

    /**
     * AC1: the poster completes an in-progress project once every milestone, if there are any, is
     * complete. The held payment is released to the applicant (US-41) and the applicant is told.
     * AC2: open milestones are named and nothing changes. AC3: the project is then closed, so its
     * milestones are locked. A project in dispute (US-42) or with a request to cancel waiting for
     * an answer (US-38) is not completed.
     */
    public ProjectDto completeProject(Long applicationId, Long userId) {
        Application application = lockedProject(applicationId, userId);
        if (!isPoster(application, userId)) {
            throw new ProjectAccessDeniedException();
        }
        Booking booking = latestBooking(applicationId);
        if (booking != null) {
            requireNotDisputed(booking);
        }
        if (!isInProgress(booking)) {
            throw new BookingConflictException(NOT_IN_PROGRESS_MESSAGE);
        }
        if (booking.hasCancellationRequest()) {
            throw new BookingConflictException(CANCEL_WAITING_MESSAGE);
        }
        List<String> open = openMilestones(booking).stream().map(Milestone::getTitle).toList();
        if (!open.isEmpty()) {
            throw new BookingConflictException(String.format(OPEN_MILESTONES_MESSAGE, String.join(", ", open)));
        }
        paymentService.releaseOnCompletion(applicationId, booking.getAmount());
        booking.setStatus(BookingStatus.COMPLETED);
        // Both can now review each other (US-43).
        application.markCompleted();
        String name = actorName(application, userId);
        String message = String.format(PROJECT_COMPLETED_MESSAGE, name, titleOf(application));
        notifyOther(application, userId, PROJECT_COMPLETED, message);
        return projectOf(application, userId);
    }

    // US-38: cancelling a project by agreement

    /**
     * AC1/AC3: either person asks to cancel an in-progress project; the other is asked to agree.
     * A project in dispute cannot be cancelled (US-42).
     */
    public ProjectDto requestCancellation(Long applicationId, String reason, Long userId) {
        Application application = lockedProject(applicationId, userId);
        Booking booking = latestBooking(applicationId);
        if (booking != null) {
            requireNotDisputed(booking);
        }
        if (!isInProgress(booking)) {
            throw new BookingConflictException("Only a project that is in progress can be cancelled.");
        }
        if (booking.hasCancellationRequest()) {
            throw new BookingConflictException(ALREADY_WAITING_MESSAGE);
        }
        requireUnpaid(applicationId);
        User requester = userById(application, userId);
        booking.requestCancellation(requester, reason.trim());
        String message = String.format(CANCEL_REQUESTED_MESSAGE, requester.getName(), titleOf(application));
        notifyOther(application, userId, CANCELLATION_REQUESTED, message);
        return projectOf(application, userId);
    }

    /** AC2: the other person agrees; the project is cancelled and any held payment refunded. */
    public ProjectDto agreeToCancellation(Long applicationId, Long userId) {
        Application application = lockedProject(applicationId, userId);
        Booking booking = openRequestToAnswer(applicationId, userId);
        requireUnpaid(applicationId);
        booking.setStatus(BookingStatus.CANCELLED);
        booking.clearCancellationRequest();
        paymentService.refundHeldPayment(applicationId);
        String name = actorName(application, userId);
        String message = String.format(PROJECT_CANCELLED_MESSAGE, name, titleOf(application));
        notifyOther(application, userId, PROJECT_CANCELLED, message);
        return projectOf(application, userId);
    }

    /** A project whose payment was already released has been paid for, so it cannot be cancelled. */
    private void requireUnpaid(Long applicationId) {
        if (paymentService.isReleased(applicationId)) {
            throw new BookingConflictException(ALREADY_RELEASED_MESSAGE);
        }
    }

    /** The other person keeps the project going; the requester hears so. */
    public ProjectDto declineCancellation(Long applicationId, Long userId) {
        Application application = lockedProject(applicationId, userId);
        Booking booking = openRequestToAnswer(applicationId, userId);
        booking.clearCancellationRequest();
        String name = actorName(application, userId);
        String message = String.format(CANCELLATION_DECLINED_MESSAGE, name, titleOf(application));
        notifyOther(application, userId, CANCELLATION_DECLINED, message);
        return projectOf(application, userId);
    }

    /** The application row is locked, so a request and its answer run one after the other. */
    private Application lockedProject(Long applicationId, Long userId) {
        Application application = lockedApplication(applicationId);
        requireMember(application, userId);
        return application;
    }

    /** The application row, locked until the transaction ends. */
    private Application lockedApplication(Long applicationId) {
        Optional<Application> found = applicationRepository.findByIdForUpdate(applicationId);
        return found.orElseThrow(() -> new ApplicationNotFoundException(applicationId));
    }

    /**
     * Only the person who did not ask answers, and only while a request is open. A dispute raised
     * after the request was sent puts it on hold until an administrator decides (US-42).
     */
    private Booking openRequestToAnswer(Long applicationId, Long userId) {
        Booking booking = latestBooking(applicationId);
        if (booking != null) {
            requireNotDisputed(booking);
        }
        if (!isInProgress(booking) || !booking.hasCancellationRequest()) {
            throw new BookingConflictException("There is no request to cancel this project.");
        }
        User requester = booking.getCancelRequestedBy();
        if (userId.equals(requester.getId())) {
            throw new ProjectAccessDeniedException();
        }
        return booking;
    }

    private User otherPerson(Application application, Long userId) {
        return isPoster(application, userId) ? application.getApplicant() : poster(application);
    }

    /** Tells the other person on the project what this user did. */
    private void notifyOther(Application application, Long userId, String type, String message) {
        notificationService.createNotification(otherPerson(application, userId), type, message, application.getId());
    }

    private CancellationDto cancellationOf(Booking booking, Application application) {
        if (booking == null || !booking.hasCancellationRequest()) {
            return null;
        }
        User requester = booking.getCancelRequestedBy();
        String requestedBy = isPoster(application, requester.getId()) ? ROLE_POSTER : ROLE_APPLICANT;
        return new CancellationDto(requestedBy, booking.getCancelReason(), booking.getCancelRequestedAt());
    }

    // Who is on the project

    /** The application, if the user is its poster or its accepted applicant. */
    Application requireProjectMember(Long applicationId, Long userId) {
        Optional<Application> found = applicationRepository.findById(applicationId);
        Application application = found.orElseThrow(() -> new ApplicationNotFoundException(applicationId));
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
        User applicant = application.getApplicant();
        return userId != null && userId.equals(applicant.getId());
    }

    private boolean isPoster(Application application, Long userId) {
        User poster = poster(application);
        return userId != null && userId.equals(poster.getId());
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
        Posting posting = application.getPosting();
        return posting.getPoster();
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
            case COMPLETED -> "COMPLETED";
            case CANCELLED -> "CANCELLED";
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
                booking.getDisputeRespondedAt(),
                booking.isDisputeDecided() ? booking.getDisputeOutcome().name() : null,
                booking.getDisputeDecisionNote(),
                booking.getDisputeDecidedAt());
    }

    /** The side of the project a user id belongs to, or null when no one is recorded. */
    private static String roleOf(Application application, Long userId) {
        if (userId == null) {
            return null;
        }
        return userId.equals(application.getApplicant().getId()) ? ROLE_APPLICANT : ROLE_POSTER;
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

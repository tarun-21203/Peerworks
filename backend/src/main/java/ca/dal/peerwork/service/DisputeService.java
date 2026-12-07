package ca.dal.peerwork.service;

import ca.dal.peerwork.admin.dto.AdminDisputeDto;
import ca.dal.peerwork.admin.dto.DisputePartyDto;
import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.DisputeConflictException;
import ca.dal.peerwork.exception.DomainExceptions.DisputeNotFoundException;
import ca.dal.peerwork.payment.Payment;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PaymentStatus;
import ca.dal.peerwork.posting.Posting;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.project.DisputeOutcome;
import ca.dal.peerwork.project.DisputeRepository;
import ca.dal.peerwork.project.DisputeStatus;
import ca.dal.peerwork.project.Milestone;
import ca.dal.peerwork.project.MilestoneRepository;
import ca.dal.peerwork.project.dto.MilestoneDto;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * US-47: an administrator reviews the disputes raised in US-42 and decides where the held payment
 * goes. Releasing pays the applicant and completes the project; refunding returns the payment to
 * the poster and cancels it. Either way the dispute closes and both students are told the outcome
 * with the administrator's note. Payments are simulated, so a decision only changes the records.
 * Reached only through {@code /api/v1/admin/**}, which SecurityConfig restricts to administrators.
 */
@Service
@Transactional(readOnly = true)
public class DisputeService {

    /** Notification type for a decided dispute; the related id is the application. */
    static final String DISPUTE_RESOLVED = "DISPUTE_RESOLVED";

    static final String ALREADY_DECIDED = "This dispute has already been decided.";
    static final String NO_OPEN_DISPUTE = "There is no open dispute on this booking.";
    static final String NOT_HELD = "Only a held payment can be released or refunded.";
    private static final String NO_PAYOUT_DETAILS =
            "%s has not set up payout details yet, so the payment cannot be released to them.";
    private static final String DECIDED_MESSAGE =
            "An administrator decided the dispute about \"%s\": the payment of %s was %s to %s. Note: %s";
    private static final String YOU = "you";
    private static final String NO_PAYMENT = "NONE";
    private static final String USER_NOT_FOUND = "Authenticated user not found: ";

    private final DisputeRepository disputeRepository;
    private final BookingRepository bookingRepository;
    private final ApplicationRepository applicationRepository;
    private final PaymentRepository paymentRepository;
    private final MilestoneRepository milestoneRepository;
    private final UserRepository userRepository;
    private final PayoutService payoutService;
    private final NotificationService notificationService;

    public DisputeService(
            DisputeRepository disputeRepository,
            BookingRepository bookingRepository,
            ApplicationRepository applicationRepository,
            PaymentRepository paymentRepository,
            MilestoneRepository milestoneRepository,
            UserRepository userRepository,
            PayoutService payoutService,
            NotificationService notificationService) {
        this.disputeRepository = disputeRepository;
        this.bookingRepository = bookingRepository;
        this.applicationRepository = applicationRepository;
        this.paymentRepository = paymentRepository;
        this.milestoneRepository = milestoneRepository;
        this.userRepository = userRepository;
        this.payoutService = payoutService;
        this.notificationService = notificationService;
    }

    /** AC1: the open disputes, the one waiting longest first; or the decided ones, latest first. */
    public List<AdminDisputeDto> listDisputes(DisputeStatus status) {
        List<Booking> bookings = disputeRepository.findWithStatus(status);
        return bookings.stream().map(this::toDto).toList();
    }

    /** AC1: one dispute with everything the administrator needs to decide it. */
    public AdminDisputeDto getDispute(Long bookingId) {
        Optional<Booking> booking = disputeRepository.findDispute(bookingId);
        return booking.map(this::toDto).orElseThrow(() -> new DisputeNotFoundException(bookingId));
    }

    /**
     * AC2: release the held payment to the applicant or refund it to the poster, and close the
     * dispute. The application row is locked before the booking is read, so when two
     * administrators decide at once the second sees the first decision. A release needs the
     * applicant's payout details, like US-41's completion. AC3: both students are told the outcome
     * and the note.
     */
    @Transactional
    public AdminDisputeDto resolve(Long bookingId, DisputeOutcome outcome, String note, Long administratorId) {
        Application application = lockApplication(findApplicationId(bookingId));
        Booking booking = findBooking(bookingId);
        requireOpenDispute(booking);
        Payment payment = heldPayment(application.getId());
        if (outcome == DisputeOutcome.RELEASE) {
            release(application, payment);
        } else {
            payment.refund();
        }
        booking.decideDispute(outcome, note.trim(), administrator(administratorId));
        notifyBoth(application, payment, booking);
        return toDto(booking);
    }

    private Long findApplicationId(Long bookingId) {
        Optional<Long> applicationId = disputeRepository.findApplicationId(bookingId);
        return applicationId.orElseThrow(() -> new BookingNotFoundException(bookingId));
    }

    private Application lockApplication(Long applicationId) {
        Optional<Application> application = applicationRepository.findByIdForUpdate(applicationId);
        return application.orElseThrow(() -> new ApplicationNotFoundException(applicationId));
    }

    /** Read only after the application lock, so a second decision sees the first. */
    private Booking findBooking(Long bookingId) {
        Optional<Booking> booking = bookingRepository.findById(bookingId);
        return booking.orElseThrow(() -> new BookingNotFoundException(bookingId));
    }

    private static void requireOpenDispute(Booking booking) {
        if (booking.isDisputeDecided()) {
            throw new DisputeConflictException(ALREADY_DECIDED);
        }
        if (booking.getStatus() != BookingStatus.IN_DISPUTE) {
            throw new DisputeConflictException(NO_OPEN_DISPUTE);
        }
    }

    private Payment heldPayment(Long applicationId) {
        Optional<Payment> payment = paymentRepository.findByApplicationId(applicationId);
        return payment.filter(DisputeService::isHeld).orElseThrow(() -> new DisputeConflictException(NOT_HELD));
    }

    private static boolean isHeld(Payment payment) {
        return payment.getStatus() == PaymentStatus.HELD;
    }

    /** The applicant is paid and the project is complete, so both can now review each other. */
    private void release(Application application, Payment payment) {
        User applicant = application.getApplicant();
        if (!payoutService.hasPayoutDetails(applicant.getId())) {
            throw new DisputeConflictException(String.format(NO_PAYOUT_DETAILS, applicant.getName()));
        }
        payment.release();
        application.markCompleted();
    }

    private User administrator(Long administratorId) {
        Optional<User> administrator = userRepository.findById(administratorId);
        return administrator.orElseThrow(() -> new IllegalStateException(USER_NOT_FOUND + administratorId));
    }

    /** AC3: the student who receives the payment hears "to you"; the other hears who got it. */
    private void notifyBoth(Application application, Payment payment, Booking booking) {
        User poster = posterOf(application);
        User applicant = application.getApplicant();
        boolean released = booking.getDisputeOutcome() == DisputeOutcome.RELEASE;
        User receiver = released ? applicant : poster;
        User other = released ? poster : applicant;
        String verb = released ? "released" : "refunded";
        Long applicationId = application.getId();
        Decision decision = Decision.of(application, payment, booking, verb);
        String receiverMessage = decision.messageFor(YOU);
        String otherMessage = decision.messageFor(receiver.getName());
        notificationService.createNotification(receiver, DISPUTE_RESOLVED, receiverMessage, applicationId);
        notificationService.createNotification(other, DISPUTE_RESOLVED, otherMessage, applicationId);
    }

    /** What both students are told about a decided dispute; only the recipient's name differs. */
    private record Decision(String title, String amount, String verb, String note) {

        static Decision of(Application application, Payment payment, Booking booking, String verb) {
            String amount = payment.getAmount().toPlainString();
            return new Decision(titleOf(application), amount, verb, booking.getDisputeDecisionNote());
        }

        String messageFor(String recipient) {
            return String.format(DECIDED_MESSAGE, title, amount, verb, recipient, note);
        }
    }

    /**
     * One argument per AdminDisputeDto field. Values that need a lookup or a choice are named
     * first, so each argument in the constructor call is a plain read.
     */
    private AdminDisputeDto toDto(Booking booking) {
        Application application = booking.getApplication();
        User poster = posterOf(application);
        User applicant = application.getApplicant();
        Optional<Payment> payment = paymentRepository.findByApplicationId(application.getId());
        BigDecimal amount = payment.map(Payment::getAmount).orElse(booking.getAmount());
        String paymentStatus = payment.map(DisputeService::statusOf).orElse(NO_PAYMENT);
        String raisedBy = roleOf(application, booking.getDisputeRaisedBy());
        String respondedBy = roleOf(application, booking.getDisputeRespondedBy());
        boolean payoutReady = payoutService.hasPayoutDetails(applicant.getId());
        return new AdminDisputeDto(
                booking.getId(),
                application.getId(),
                postingIdOf(application),
                titleOf(application),
                amount,
                paymentStatus,
                booking.getScope(),
                booking.getDueDate(),
                DisputePartyDto.from(poster),
                DisputePartyDto.from(applicant),
                raisedBy,
                booking.getDisputeReason(),
                booking.getDisputeRaisedAt(),
                booking.getDisputeResponse(),
                respondedBy,
                booking.getDisputeRespondedAt(),
                payoutReady,
                milestonesOf(booking),
                disputeStatusOf(booking),
                outcomeOf(booking),
                booking.getDisputeDecisionNote(),
                decidedByName(booking),
                booking.getDisputeDecidedAt());
    }

    private static User posterOf(Application application) {
        Posting posting = application.getPosting();
        return posting.getPoster();
    }

    private static Long postingIdOf(Application application) {
        Posting posting = application.getPosting();
        return posting.getId();
    }

    private static String titleOf(Application application) {
        Posting posting = application.getPosting();
        return posting.getTitle();
    }

    private static Long applicantId(Application application) {
        User applicant = application.getApplicant();
        return applicant.getId();
    }

    private static String statusOf(Payment payment) {
        PaymentStatus status = payment.getStatus();
        return status.name();
    }

    private static String disputeStatusOf(Booking booking) {
        DisputeStatus status = booking.isDisputeDecided() ? DisputeStatus.RESOLVED : DisputeStatus.OPEN;
        return status.name();
    }

    /** Null while the dispute is open, so the page can tell "not decided" from an outcome. */
    private static String outcomeOf(Booking booking) {
        if (!booking.isDisputeDecided()) {
            return null;
        }
        DisputeOutcome outcome = booking.getDisputeOutcome();
        return outcome.name();
    }

    private static String decidedByName(Booking booking) {
        User decidedBy = booking.getDisputeDecidedBy();
        return decidedBy == null ? null : decidedBy.getName();
    }

    private List<MilestoneDto> milestonesOf(Booking booking) {
        List<Milestone> milestones = milestoneRepository.findByBookingIdOrderByDueDateAscIdAsc(booking.getId());
        return milestones.stream().map(ProjectService::toDto).toList();
    }

    /** The side of the project a user id belongs to, or null when no one is recorded. */
    private static String roleOf(Application application, Long userId) {
        if (userId == null) {
            return null;
        }
        return userId.equals(applicantId(application)) ? "APPLICANT" : "POSTER";
    }
}

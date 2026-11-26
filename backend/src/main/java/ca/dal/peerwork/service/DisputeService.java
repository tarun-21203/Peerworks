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
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.project.DisputeOutcome;
import ca.dal.peerwork.project.DisputeRepository;
import ca.dal.peerwork.project.DisputeStatus;
import ca.dal.peerwork.project.MilestoneRepository;
import ca.dal.peerwork.project.dto.MilestoneDto;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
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
        List<Booking> bookings =
                status == DisputeStatus.RESOLVED ? disputeRepository.findDecided() : disputeRepository.findOpen();
        return bookings.stream().map(this::toDto).toList();
    }

    /** AC1: one dispute with everything the administrator needs to decide it. */
    public AdminDisputeDto getDispute(Long bookingId) {
        return disputeRepository
                .findDispute(bookingId)
                .map(this::toDto)
                .orElseThrow(() -> new DisputeNotFoundException(bookingId));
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
        Long applicationId = disputeRepository.findApplicationId(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
        Application application = lockApplication(applicationId);
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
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

    private Application lockApplication(Long applicationId) {
        return applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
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
        return paymentRepository.findByApplicationId(applicationId)
                .filter(payment -> payment.getStatus() == PaymentStatus.HELD)
                .orElseThrow(() -> new DisputeConflictException(NOT_HELD));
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
        return userRepository.findById(administratorId)
                .orElseThrow(() -> new IllegalStateException("Authenticated user not found: " + administratorId));
    }

    /** AC3: the student who receives the payment hears "to you"; the other hears who got it. */
    private void notifyBoth(Application application, Payment payment, Booking booking) {
        User poster = application.getPosting().getPoster();
        User applicant = application.getApplicant();
        boolean released = booking.getDisputeOutcome() == DisputeOutcome.RELEASE;
        User receiver = released ? applicant : poster;
        User other = released ? poster : applicant;
        String verb = released ? "released" : "refunded";
        notificationService.createNotification(
                receiver, DISPUTE_RESOLVED, decidedMessage(application, payment, booking, verb, YOU),
                application.getId());
        notificationService.createNotification(
                other, DISPUTE_RESOLVED, decidedMessage(application, payment, booking, verb, receiver.getName()),
                application.getId());
    }

    private static String decidedMessage(
            Application application, Payment payment, Booking booking, String verb, String recipient) {
        return String.format(
                DECIDED_MESSAGE,
                application.getPosting().getTitle(),
                payment.getAmount().toPlainString(),
                verb,
                recipient,
                booking.getDisputeDecisionNote());
    }

    private AdminDisputeDto toDto(Booking booking) {
        Application application = booking.getApplication();
        User poster = application.getPosting().getPoster();
        User applicant = application.getApplicant();
        Optional<Payment> payment = paymentRepository.findByApplicationId(application.getId());
        User decidedBy = booking.getDisputeDecidedBy();
        return new AdminDisputeDto(
                booking.getId(),
                application.getId(),
                application.getPosting().getId(),
                application.getPosting().getTitle(),
                payment.map(Payment::getAmount).orElse(booking.getAmount()),
                payment.map(p -> p.getStatus().name()).orElse("NONE"),
                booking.getScope(),
                booking.getDueDate(),
                DisputePartyDto.from(poster),
                DisputePartyDto.from(applicant),
                roleOf(application, booking.getDisputeRaisedBy()),
                booking.getDisputeReason(),
                booking.getDisputeRaisedAt(),
                booking.getDisputeResponse(),
                roleOf(application, booking.getDisputeRespondedBy()),
                booking.getDisputeRespondedAt(),
                payoutService.hasPayoutDetails(applicant.getId()),
                milestonesOf(booking),
                (booking.isDisputeDecided() ? DisputeStatus.RESOLVED : DisputeStatus.OPEN).name(),
                booking.isDisputeDecided() ? booking.getDisputeOutcome().name() : null,
                booking.getDisputeDecisionNote(),
                decidedBy == null ? null : decidedBy.getName(),
                booking.getDisputeDecidedAt());
    }

    private List<MilestoneDto> milestonesOf(Booking booking) {
        return milestoneRepository.findByBookingIdOrderByDueDateAscIdAsc(booking.getId()).stream()
                .map(ProjectService::toDto)
                .toList();
    }

    /** The side of the project a user id belongs to, or null when no one is recorded. */
    private static String roleOf(Application application, Long userId) {
        if (userId == null) {
            return null;
        }
        return userId.equals(application.getApplicant().getId()) ? "APPLICANT" : "POSTER";
    }
}

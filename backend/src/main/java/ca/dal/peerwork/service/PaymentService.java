package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotAcceptedException;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.DisputeConflictException;
import ca.dal.peerwork.exception.DomainExceptions.NoHeldPaymentException;
import ca.dal.peerwork.exception.DomainExceptions.PaymentDeclinedException;
import ca.dal.peerwork.exception.DomainExceptions.PaymentNotAllowedException;
import ca.dal.peerwork.payment.Payment;
import ca.dal.peerwork.payment.PaymentGateway;
import ca.dal.peerwork.payment.PaymentRepository;
import ca.dal.peerwork.payment.PaymentStatus;
import ca.dal.peerwork.payment.dto.PayRequest;
import ca.dal.peerwork.payment.dto.PaymentDto;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.user.User;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Backs escrow payments (US-39, US-41). The poster pays the posting's compensation up front and
 * PeerWork holds it; the booking is the ACCEPTED application. When the poster marks the project
 * complete, the held payment is released to the applicant (US-41). Payments are simulated: no real
 * money moves and no external service is called. A declined payment holds nothing, and paying
 * twice returns the existing held payment instead of charging again.
 */
@Service
@Transactional
public class PaymentService {

    /** Notification type for a released payment; the related id is the application. */
    private static final String PAYMENT_RELEASED = "PAYMENT_RELEASED";

    /** US-42 AC3: the payment stays held while a dispute is open. */
    private static final String DISPUTE_OPEN_MESSAGE =
            "The payment cannot be released while a dispute is open. An administrator must decide first.";

    private final ApplicationRepository applicationRepository;
    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final PaymentGateway paymentGateway;
    private final NotificationService notificationService;
    private final PayoutService payoutService;

    public PaymentService(
            ApplicationRepository applicationRepository,
            PaymentRepository paymentRepository,
            BookingRepository bookingRepository,
            PaymentGateway paymentGateway,
            NotificationService notificationService,
            PayoutService payoutService) {
        this.applicationRepository = applicationRepository;
        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.paymentGateway = paymentGateway;
        this.notificationService = notificationService;
        this.payoutService = payoutService;
    }

    /** US-39 AC1: pay on a confirmed booking and hold the agreed amount. */
    public PaymentDto pay(Long userId, PayRequest request) {
        Application application = findApplication(request.applicationId());
        var posting = application.getPosting();
        var poster = posting.getPoster();
        if (!poster.getId().equals(userId)) {
            throw new PaymentNotAllowedException();
        }
        Optional<Payment> existing = paymentRepository.findByApplicationId(application.getId());
        if (existing.isPresent()) {
            return PaymentDto.from(existing.get());
        }
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new ApplicationNotAcceptedException(application.getId());
        }
        BigDecimal amount = posting.getCompensation();
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return PaymentDto.noPaymentRequired(application.getId());
        }
        PaymentGateway.PaymentAttempt attempt = paymentGateway.charge(amount, request.cardNumber());
        if (!attempt.success()) {
            throw new PaymentDeclinedException();
        }
        Payment payment =
                new Payment(application, amount, attempt.reference(), attempt.cardLast4());
        return PaymentDto.from(paymentRepository.save(payment));
    }

    /** US-39 AC1: the poster and the applicant can both see the held status. */
    @Transactional(readOnly = true)
    public PaymentDto paymentStatus(Long userId, Long applicationId) {
        Application application = findApplication(applicationId);
        var posting = application.getPosting();
        var poster = posting.getPoster();
        var applicant = application.getApplicant();
        boolean isPoster = poster.getId().equals(userId);
        boolean isApplicant = applicant.getId().equals(userId);
        if (!isPoster && !isApplicant) {
            throw new PaymentNotAllowedException();
        }
        Optional<Payment> payment = paymentRepository.findByApplicationId(applicationId);
        return payment.map(PaymentDto::from).orElseGet(() -> PaymentDto.none(applicationId));
    }

    /**
     * US-41 AC1: the poster marks the project complete and the held payment is released to the
     * applicant. The release is the completion action: no separate "project complete" state
     * exists, the payment's RELEASED status records it. Only the poster can release, and only
     * once the applicant can be paid out; marking complete twice returns the released payment
     * without notifying again. US-42 AC3: a dispute on the booking blocks the release.
     */
    public PaymentDto complete(Long userId, Long applicationId) {
        Application application = findApplication(applicationId);
        var posting = application.getPosting();
        var poster = posting.getPoster();
        if (!poster.getId().equals(userId)) {
            throw new PaymentNotAllowedException();
        }
        Optional<Payment> existing = paymentRepository.findByApplicationId(application.getId());
        if (existing.isPresent() && existing.get().getStatus() == PaymentStatus.RELEASED) {
            application.markCompleted();
            applicationRepository.save(application);
            return PaymentDto.from(existing.get());
        }
        if (existing.isPresent() && existing.get().getStatus() == PaymentStatus.REFUNDED) {
            // US-38: the project was cancelled and the payment went back to the poster.
            throw new NoHeldPaymentException(application.getId());
        }
        // US-42 AC3: the payment stays held while a dispute is open; an administrator decides (US-47).
        requireNoOpenDispute(application.getId());
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new ApplicationNotAcceptedException(application.getId());
        }
        BigDecimal amount = posting.getCompensation();
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            application.markCompleted();
            applicationRepository.save(application);
            return PaymentDto.noPaymentRequired(application.getId());
        }
        Payment payment =
                existing.orElseThrow(() -> new NoHeldPaymentException(application.getId()));
        User applicant = application.getApplicant();
        payoutService.requirePayoutDetailsForBooking(applicant.getId(), amount);
        payment.release();
        Payment released = paymentRepository.save(payment);
        application.markCompleted();
        applicationRepository.save(application);
        notifyRelease(application, released);
        return PaymentDto.from(released);
    }

    /** US-41 AC3: both the poster and the applicant are told the payment was released. */
    private void notifyRelease(Application application, Payment payment) {
        var posting = application.getPosting();
        User poster = posting.getPoster();
        User applicant = application.getApplicant();
        String amount = payment.getAmount().toPlainString();
        String applicantMessage = releasedMessage(amount, posting.getTitle(), "you");
        String posterMessage = releasedMessage(amount, posting.getTitle(), applicant.getName());
        notificationService.createNotification(
                applicant, PAYMENT_RELEASED, applicantMessage, application.getId());
        notificationService.createNotification(
                poster, PAYMENT_RELEASED, posterMessage, application.getId());
    }

    /** Builds the "payment released" message; the ending names who received it. */
    private String releasedMessage(String amount, String title, String recipient) {
        return "Payment of "
                + amount
                + " for \""
                + title
                + "\" has been released to "
                + recipient
                + ".";
    }

    /**
     * US-36: completing the project releases its held payment to the applicant (US-41), once the
     * applicant can be paid out, and both are told. When the two agreed an amount that was never
     * paid into escrow there is nothing to release, so the project cannot be completed yet; with
     * no agreed amount there is nothing to do.
     */
    public void releaseOnCompletion(Long applicationId, BigDecimal agreedAmount) {
        Optional<Payment> held = paymentRepository.findByApplicationId(applicationId)
                .filter(payment -> payment.getStatus() == PaymentStatus.HELD);
        if (held.isEmpty()) {
            if (agreedAmount != null && agreedAmount.compareTo(BigDecimal.ZERO) > 0) {
                throw new NoHeldPaymentException(applicationId);
            }
            return;
        }
        Payment payment = held.get();
        Application application = payment.getApplication();
        payoutService.requirePayoutDetailsForBooking(application.getApplicant().getId(), payment.getAmount());
        payment.release();
        notifyRelease(application, paymentRepository.save(payment));
    }

    /**
     * US-38 AC2: a cancelled project refunds a held payment to the poster. Payments are
     * simulated, so the refund only marks the record; nothing is held means nothing to do.
     */
    public void refundHeldPayment(Long applicationId) {
        paymentRepository.findByApplicationId(applicationId)
                .filter(payment -> payment.getStatus() == PaymentStatus.HELD)
                .ifPresent(Payment::refund);
    }

    /** US-38: once a payment is released, the project it paid for can no longer be cancelled. */
    public boolean isReleased(Long applicationId) {
        return paymentRepository.findByApplicationId(applicationId)
                .map(payment -> payment.getStatus() == PaymentStatus.RELEASED)
                .orElse(false);
    }

    private Application findApplication(Long applicationId) {
        Optional<Application> found = applicationRepository.findById(applicationId);
        return found.orElseThrow(() -> new ApplicationNotFoundException(applicationId));
    }

    /** US-42 AC3: the latest booking of the application must not be in dispute. */
    private void requireNoOpenDispute(Long applicationId) {
        Optional<Booking> latest = bookingRepository.findFirstByApplicationIdOrderByIdDesc(applicationId);
        boolean disputed = latest.isPresent() && latest.get().getStatus() == BookingStatus.IN_DISPUTE;
        if (disputed) {
            throw new DisputeConflictException(DISPUTE_OPEN_MESSAGE);
        }
    }
}

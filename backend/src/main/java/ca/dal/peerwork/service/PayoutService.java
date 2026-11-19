package ca.dal.peerwork.service;

import ca.dal.peerwork.exception.DomainExceptions.PayoutDetailsRequiredException;
import ca.dal.peerwork.exception.DomainExceptions.UserNotFoundException;
import ca.dal.peerwork.payment.PayoutDetails;
import ca.dal.peerwork.payment.PayoutRepository;
import ca.dal.peerwork.payment.dto.PayoutDetailsDto;
import ca.dal.peerwork.payment.dto.PayoutDetailsRequest;
import ca.dal.peerwork.user.User;
import ca.dal.peerwork.user.UserRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Backs payout details (US-40). A student sets up a bank account so a
 * confirmed booking can be paid out; only the last four account digits are
 * kept, never the full number. One row per user: saving again replaces the
 * stored details. A booking with an agreed amount cannot be confirmed
 * until payout details exist.
 */
@Service
@Transactional
public class PayoutService {

    private static final int LAST_FOUR_DIGITS = 4;

    private final PayoutRepository payoutRepository;
    private final ProfileService profileService;
    private final UserRepository userRepository;

    public PayoutService(
            PayoutRepository payoutRepository,
            ProfileService profileService,
            UserRepository userRepository) {
        this.payoutRepository = payoutRepository;
        this.profileService = profileService;
        this.userRepository = userRepository;
    }

    /** US-40 AC1: save (or replace) the user's payout details. */
    public PayoutDetailsDto savePayoutDetails(Long userId, PayoutDetailsRequest request) {
        profileService.requireActiveProfile(userId);
        String last4 = last4Of(request.accountNumber());
        Optional<PayoutDetails> existing = payoutRepository.findByUserId(userId);
        PayoutDetails details;
        if (existing.isPresent()) {
            details = existing.get();
            details.update(
                    request.accountHolderName().trim(), request.bankName().trim(), last4);
        } else {
            User user =
                    userRepository
                            .findById(userId)
                            .orElseThrow(() -> new UserNotFoundException(userId));
            details =
                    new PayoutDetails(
                            user, request.accountHolderName().trim(), request.bankName().trim(), last4);
        }
        return PayoutDetailsDto.from(payoutRepository.save(details));
    }

    /** US-40 AC3: the user's own masked details, if set up. */
    @Transactional(readOnly = true)
    public Optional<PayoutDetailsDto> getPayoutDetails(Long userId) {
        return payoutRepository.findByUserId(userId).map(PayoutDetailsDto::from);
    }

    /** US-40 AC2: whether the user has payout details set up. */
    @Transactional(readOnly = true)
    public boolean hasPayoutDetails(Long userId) {
        return payoutRepository.existsByUserId(userId);
    }

    /**
     * US-40 AC2: seam for the booking-confirm flow (US-32). A booking with an
     * agreed amount (positive) cannot be confirmed until payout details
     * exist; a booking with no agreed amount needs none.
     */
    @Transactional(readOnly = true)
    public void requirePayoutDetailsForBooking(Long userId, BigDecimal amount) {
        if (hasAgreedAmount(amount) && !hasPayoutDetails(userId)) {
            throw new PayoutDetailsRequiredException();
        }
    }

    private boolean hasAgreedAmount(BigDecimal amount) {
        return amount != null && amount.compareTo(BigDecimal.ZERO) > 0;
    }

    private String last4Of(String accountNumber) {
        return accountNumber.substring(accountNumber.length() - LAST_FOUR_DIGITS);
    }
}

package ca.dal.peerwork.payment;

import java.math.BigDecimal;

/**
 * Charges a payment for an escrow hold (US-39). The only implementation is
 * the local simulation; a real gateway can replace it without changing the
 * callers.
 */
public interface PaymentGateway {

    PaymentAttempt charge(BigDecimal amount, String cardNumber);

    record PaymentAttempt(boolean success, String reference, String cardLast4, String failureReason) {}
}

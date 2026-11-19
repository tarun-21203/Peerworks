package ca.dal.peerwork.payment;

/**
 * Status of an escrow payment. HELD while the amount is held, RELEASED once the poster marks the
 * project complete (US-41); NONE and NO_PAYMENT_REQUIRED are API outcomes.
 */
public enum PaymentStatus {
    HELD,
    RELEASED
}

package ca.dal.peerwork.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** A held payment ends exactly once: released (US-41) or refunded (US-38), never both. */
class PaymentTransitionTest {

    private static Payment held() {
        return new Payment(null, new BigDecimal("80.00"), "sim-test", "4242");
    }

    @Test
    void aRefundedPaymentCannotBeReleased() {
        Payment payment = held();
        payment.refund();

        assertThrows(IllegalStateException.class, payment::release);
        assertEquals(PaymentStatus.REFUNDED, payment.getStatus());
    }

    @Test
    void aReleasedPaymentCannotBeRefunded() {
        Payment payment = held();
        payment.release();

        assertThrows(IllegalStateException.class, payment::refund);
        assertEquals(PaymentStatus.RELEASED, payment.getStatus());
    }
}

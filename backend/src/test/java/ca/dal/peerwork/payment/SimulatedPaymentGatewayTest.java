package ca.dal.peerwork.payment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/**
 * US-39 (TDD, test-first): the simulated payment gateway charges no real
 * money. Card 4242424242424242 always succeeds, 4000000000000002 always
 * declines, and anything else declines. Full card numbers are never kept:
 * only the last four digits travel with the charge.
 */
class SimulatedPaymentGatewayTest {

    private final PaymentGateway gateway = new SimulatedPaymentGateway();

    @Test
    void successCardSucceedsWithReferenceAndLastFour() {
        PaymentGateway.PaymentAttempt attempt =
                gateway.charge(new BigDecimal("20.00"), "4242424242424242");

        assertTrue(attempt.success());
        assertEquals("4242", attempt.cardLast4());
        assertTrue(attempt.reference().startsWith("sim-"));
    }

    @Test
    void declineCardDeclines() {
        PaymentGateway.PaymentAttempt attempt =
                gateway.charge(new BigDecimal("20.00"), "4000000000000002");

        assertFalse(attempt.success());
        assertEquals("0002", attempt.cardLast4());
    }

    @Test
    void unknownCardDeclines() {
        PaymentGateway.PaymentAttempt attempt =
                gateway.charge(new BigDecimal("20.00"), "5555555555554444");

        assertFalse(attempt.success());
    }

    @Test
    void blankCardDeclines() {
        assertFalse(gateway.charge(new BigDecimal("20.00"), "").success());
        assertFalse(gateway.charge(new BigDecimal("20.00"), null).success());
    }
}

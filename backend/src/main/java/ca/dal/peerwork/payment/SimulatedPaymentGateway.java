package ca.dal.peerwork.payment;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Local simulated payment gateway (US-39). No real money moves and no
 * external service is called. Card 4242424242424242 always succeeds,
 * 4000000000000002 always declines, and anything else declines. Only the
 * last four digits of the card are kept.
 */
@Component
public class SimulatedPaymentGateway implements PaymentGateway {

    private static final String SUCCESS_CARD = "4242424242424242";
    private static final int LAST_FOUR_DIGITS = 4;

    @Override
    public PaymentAttempt charge(BigDecimal amount, String cardNumber) {
        String normalized = cardNumber == null ? "" : cardNumber.replaceAll("\\s", "");
        String last4 = last4(normalized);
        if (SUCCESS_CARD.equals(normalized)) {
            return new PaymentAttempt(true, "sim-" + UUID.randomUUID(), last4, null);
        }
        return new PaymentAttempt(false, null, last4, "Card declined.");
    }

    private String last4(String cardNumber) {
        if (cardNumber.length() >= LAST_FOUR_DIGITS) {
            return cardNumber.substring(cardNumber.length() - LAST_FOUR_DIGITS);
        }
        return cardNumber;
    }
}

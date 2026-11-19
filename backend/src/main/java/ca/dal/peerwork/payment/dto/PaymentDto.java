package ca.dal.peerwork.payment.dto;

import ca.dal.peerwork.payment.Payment;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * An escrow payment as the poster and the applicant see it (US-39, US-41). The status is HELD
 * once the amount is held, RELEASED once the poster marks the project complete, NONE when
 * nothing is held, and NO_PAYMENT_REQUIRED when the booking has no agreed amount.
 */
public record PaymentDto(
        Long id,
        Long applicationId,
        BigDecimal amount,
        String status,
        String gatewayReference,
        String cardLast4,
        Instant createdAt) {

    public static PaymentDto from(Payment payment) {
        return new PaymentDto(
                payment.getId(),
                payment.getApplication().getId(),
                payment.getAmount(),
                payment.getStatus().name(),
                payment.getGatewayReference(),
                payment.getCardLast4(),
                payment.getCreatedAt());
    }

    public static PaymentDto noPaymentRequired(Long applicationId) {
        return new PaymentDto(applicationId, null, "NO_PAYMENT_REQUIRED", null, null, null);
    }

    public static PaymentDto none(Long applicationId) {
        return new PaymentDto(applicationId, null, "NONE", null, null, null);
    }

    // Secondary constructor for outcomes without a stored payment: id stays null.
    private PaymentDto(
            Long applicationId,
            BigDecimal amount,
            String status,
            String gatewayReference,
            String cardLast4,
            Instant createdAt) {
        this(null, applicationId, amount, status, gatewayReference, cardLast4, createdAt);
    }
}

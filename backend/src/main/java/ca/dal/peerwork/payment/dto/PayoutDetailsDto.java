package ca.dal.peerwork.payment.dto;

import ca.dal.peerwork.payment.PayoutDetails;
import java.time.Instant;

/**
 * Payout details as the owner sees them (US-40). Masked: only the last four
 * account digits are ever returned, never the full account number.
 */
public record PayoutDetailsDto(
        String accountHolderName, String bankName, String accountLast4, Instant updatedAt) {

    public static PayoutDetailsDto from(PayoutDetails details) {
        return new PayoutDetailsDto(
                details.getAccountHolderName(),
                details.getBankName(),
                details.getAccountLast4(),
                details.getUpdatedAt());
    }
}

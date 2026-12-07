package ca.dal.peerwork.payment.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Bank account details for a payout setup (US-40). The full account number
 * is accepted once, reduced to its last four digits by the service, and
 * never stored or returned.
 */
public record PayoutDetailsRequest(
        @NotBlank(message = "Account holder name is required")
                @Size(max = 100, message = "Account holder name must be 100 characters or fewer")
                String accountHolderName,
        @NotBlank(message = "Bank name is required")
                @Size(max = 100, message = "Bank name must be 100 characters or fewer")
                String bankName,
        @NotNull(message = "Account number is required")
                @Pattern(regexp = "\\d{7,12}", message = "Account number must be 7 to 12 digits")
                String accountNumber) {}

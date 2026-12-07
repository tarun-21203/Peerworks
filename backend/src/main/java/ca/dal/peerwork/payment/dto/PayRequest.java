package ca.dal.peerwork.payment.dto;

import ca.dal.peerwork.payment.UnexpiredCard;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** Card details for a simulated escrow payment (US-39). Only the card number affects the outcome. */
public record PayRequest(
        @NotNull(message = "Application is required") Long applicationId,
        @NotNull(message = "Card number is required")
                @Pattern(regexp = "\\d{16}", message = "Card number must be 16 digits")
                String cardNumber,
        @NotNull(message = "Expiry is required")
                @Pattern(regexp = "(0[1-9]|1[0-2])/\\d{2}", message = "Expiry must be MM/YY")
                @UnexpiredCard
                String expiry,
        @NotNull(message = "CVC is required")
                @Pattern(regexp = "\\d{3}", message = "CVC must be 3 digits")
                String cvc) {}

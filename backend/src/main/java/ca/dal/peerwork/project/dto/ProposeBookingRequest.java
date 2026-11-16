package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;

/** US-32 AC1: the agreed scope and due date; an amount only when paying through PeerWork. */
public record ProposeBookingRequest(
        @NotBlank(message = "Scope is required")
                @Size(max = 5000, message = "Scope must be 5000 characters or fewer")
                String scope,
        @NotNull(message = "Due date is required")
                @FutureOrPresent(message = "Due date cannot be in the past")
                LocalDate dueDate,
        @Positive(message = "Amount must be greater than zero")
                @Digits(integer = 8, fraction = 2, message = "Amount can have at most 2 decimal places")
                BigDecimal amount) {}

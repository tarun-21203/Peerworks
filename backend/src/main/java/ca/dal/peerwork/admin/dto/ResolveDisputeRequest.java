package ca.dal.peerwork.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * US-47 AC2: the administrator's decision on a dispute. The outcome is RELEASE (the payment goes
 * to the applicant) or REFUND (it goes back to the poster); the note tells both students why.
 */
public record ResolveDisputeRequest(
        @NotNull(message = "Outcome is required")
                @Pattern(regexp = "RELEASE|REFUND", message = "Outcome must be RELEASE or REFUND")
                String outcome,
        @NotBlank(message = "Note is required")
                @Size(max = 500, message = "Note must be 500 characters or fewer")
                String note) {}

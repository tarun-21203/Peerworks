package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-42 AC1: either party raises a dispute about a held payment with a short reason. */
public record RaiseDisputeRequest(
        @NotBlank(message = "Reason is required")
                @Size(max = 500, message = "Reason must be 500 characters or fewer")
                String reason) {}

package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-38 AC1: a cancellation is requested with a short reason. */
public record CancellationRequest(
        @NotBlank(message = "Reason is required")
                @Size(max = 500, message = "Reason must be 500 characters or fewer")
                String reason) {}

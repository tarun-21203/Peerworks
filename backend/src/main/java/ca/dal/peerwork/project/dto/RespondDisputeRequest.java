package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-42 AC2: the other side adds their own account of the dispute. */
public record RespondDisputeRequest(
        @NotBlank(message = "Response is required")
                @Size(max = 500, message = "Response must be 500 characters or fewer")
                String response) {}

package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-35 AC2: the poster sends a milestone back with a short note for the applicant. */
public record SendBackMilestoneRequest(
        @NotBlank(message = "Note is required")
                @Size(max = 500, message = "Note must be 500 characters or fewer")
                String note) {}

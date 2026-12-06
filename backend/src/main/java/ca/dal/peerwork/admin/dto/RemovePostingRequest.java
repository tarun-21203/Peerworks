package ca.dal.peerwork.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-45: reason supplied by an administrator when removing a posting. */
public record RemovePostingRequest(
        @NotBlank(message = "Reason is required")
                @Size(max = 500, message = "Reason must be 500 characters or fewer")
                String reason) {}

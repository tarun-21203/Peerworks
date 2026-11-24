package ca.dal.peerwork.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** US-46 AC1: the administrator's short reason for suspending a user. */
public record SuspendUserRequest(
        @NotBlank(message = "Reason is required")
                @Size(max = 500, message = "Reason must be 500 characters or fewer")
                String reason) {}

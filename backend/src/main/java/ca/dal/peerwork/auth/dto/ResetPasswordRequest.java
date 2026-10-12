package ca.dal.peerwork.auth.dto;

import ca.dal.peerwork.auth.StrongPassword;
import jakarta.validation.constraints.NotBlank;

public record ResetPasswordRequest(
        @NotBlank(message = "Token is required") String token,
        @StrongPassword String newPassword) {}

package ca.dal.peerwork.auth.dto;

import ca.dal.peerwork.auth.DalEmail;
import ca.dal.peerwork.auth.StrongPassword;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Name is required")
                @Size(max = 255, message = "Name must be 255 characters or fewer")
                String name,
        @NotBlank(message = "Email is required") @DalEmail String email,
        @NotBlank(message = "Password is required") @StrongPassword String password) {}

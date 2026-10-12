package ca.dal.peerwork.auth.dto;

import ca.dal.peerwork.auth.DalEmail;
import ca.dal.peerwork.auth.StrongPassword;
import jakarta.validation.constraints.NotBlank;

public record RegisterRequest(
        @NotBlank(message = "Name is required") String name,
        @NotBlank(message = "Email is required") @DalEmail String email,
        @NotBlank(message = "Password is required") @StrongPassword String password) {}

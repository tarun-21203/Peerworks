package ca.dal.peerwork.application.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ApplyPostingRequest(
        @NotBlank(message = "Note is required")
                @Size(max = 500, message = "Note cannot exceed 500 characters")
                String shortNote) {}

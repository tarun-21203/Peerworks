package ca.dal.peerwork.posting.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record CreatePostingRequest(
        @NotBlank(message = "Title is required") String title,
        @NotBlank(message = "Description is required") String description,
        @NotBlank(message = "Skill needed is required") String skillNeeded,
        @NotBlank(message = "Domain is required") String domain,
        @NotBlank(message = "Time commitment is required") String timeCommitment,
        @NotBlank(message = "Commitment type is required") String commitmentType,
        @NotNull(message = "Compensation is required")
                @DecimalMin(value = "0.01", message = "Compensation must be greater than 0")
                BigDecimal compensation) {}

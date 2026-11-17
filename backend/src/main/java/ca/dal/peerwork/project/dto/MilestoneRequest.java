package ca.dal.peerwork.project.dto;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** US-33 AC2: a milestone needs a title and a due date, which cannot be in the past (like a booking's). */
public record MilestoneRequest(
        @NotBlank(message = "Title is required")
                @Size(max = 200, message = "Title must be 200 characters or fewer")
                String title,
        @NotNull(message = "Due date is required")
                @FutureOrPresent(message = "Due date cannot be in the past")
                LocalDate dueDate) {}

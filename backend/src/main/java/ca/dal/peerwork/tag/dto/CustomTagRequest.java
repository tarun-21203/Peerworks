package ca.dal.peerwork.tag.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** A student-entered tag name, e.g. "C++" or "UI/UX" (US-05). */
public record CustomTagRequest(
        @NotBlank(message = "Tag name is required")
        @Size(max = 50, message = "Tag name must be 50 characters or fewer")
        @Pattern(
                regexp = "^[\\p{L}\\p{N} &+#./()'-]*$",
                message = "Tag name can only use letters, numbers, spaces and & + # . / ( ) ' -")
        String name) {}

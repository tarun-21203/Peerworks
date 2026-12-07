package ca.dal.peerwork.profile.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.Set;

/** Body for creating (US-04) and editing (US-06) a profile. Same rules for both. */
public record ProfileRequest(
        @NotBlank(message = "Name is required")
                @Size(max = 255, message = "Name must be 255 characters or fewer")
                String name,
        @NotBlank(message = "Department is required")
                @Size(max = 255, message = "Department must be 255 characters or fewer")
                String department,
        @Size(max = 500, message = "Bio must be 500 characters or fewer") String bio,
        @NotEmpty(message = "Choose at least one interest tag") Set<Long> interestIds,
        Set<Long> skillIds) {

    public ProfileRequest {
        skillIds = skillIds == null ? Set.of() : skillIds; // expertise tags are optional
    }
}

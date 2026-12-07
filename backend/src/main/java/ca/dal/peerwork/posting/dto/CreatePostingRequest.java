package ca.dal.peerwork.posting.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * A new or edited posting (US-07, US-10). The limits match the postings table, so input the
 * database cannot hold is a 400 with a field message, not a 500. Each pattern also accepts a
 * blank value, so a missing field reports only its "is required" message.
 */
public record CreatePostingRequest(
        @NotBlank(message = "Title is required")
                @Size(max = 255, message = "Title must be 255 characters or fewer")
                String title,
        @NotBlank(message = "Description is required")
                @Size(max = 5000, message = "Description must be 5000 characters or fewer")
                String description,
        @NotBlank(message = "Skill needed is required")
                @Size(max = 255, message = "Skill needed must be 255 characters or fewer")
                String skillNeeded,
        @NotBlank(message = "Domain is required")
                @Pattern(regexp = BLANK + "|" + DOMAINS, message = "Choose a domain from the list")
                String domain,
        @NotBlank(message = "Time commitment is required")
                @Pattern(regexp = BLANK + "|" + HOURS, message = "Enter the hours as a number from 1 to 168")
                String timeCommitment,
        @NotBlank(message = "Commitment type is required")
                @Pattern(regexp = BLANK + "|" + COMMITMENT_TYPES, message = "Choose part-time, flexible or one-time")
                String commitmentType,
        @NotNull(message = "Compensation is required")
                @DecimalMin(value = "0.01", message = "Compensation must be greater than 0")
                @Digits(integer = 8, fraction = 2, message = "Compensation can be at most 99999999.99, in dollars and cents")
                BigDecimal compensation) {

    /** Left to @NotBlank, so a blank field gets one message. */
    static final String BLANK = "\\s*";

    /** The domains the create form offers, in any letter case (interest matching ignores case too). */
    static final String DOMAINS = "(?i)(Software|Data Science|Design|Research|Tutoring)";

    /** 1 to 168 hours (one week), per week or in total for a one-time job: "10 hours/week", "6 hours total". */
    static final String HOURS = "([1-9]|[1-9]\\d|1[0-5]\\d|16[0-8]) hours?(/week| total)";

    static final String COMMITMENT_TYPES = "PART_TIME|FLEXIBLE|ONE_TIME";
}

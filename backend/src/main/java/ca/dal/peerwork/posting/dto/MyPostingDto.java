package ca.dal.peerwork.posting.dto;

import java.math.BigDecimal;
import java.time.Instant;

/** One of the poster's own postings on My Postings (US-09), with its status and applicant count. */
public record MyPostingDto(
        Long id,
        String title,
        String skillNeeded,
        String domain,
        String timeCommitment,
        String commitmentType,
        BigDecimal compensation,
        String status,
        Instant createdAt,
        long applicantCount) {}

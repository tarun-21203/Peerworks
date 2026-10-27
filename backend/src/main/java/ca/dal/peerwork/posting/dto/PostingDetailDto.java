package ca.dal.peerwork.posting.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record PostingDetailDto(
        Long id,
        String title,
        String description,
        String skillNeeded,
        String domain,
        String timeCommitment,
        String commitmentType,
        BigDecimal compensation,
        String status,
        Long posterId,
        String posterName,
        String posterDepartment,
        String posterEmail,
        Instant createdAt,
        boolean hasApplied,
        boolean isOwner,
        // US-29: the viewer's own application, so an applicant can open its conversation; null otherwise.
        Long myApplicationId) {}

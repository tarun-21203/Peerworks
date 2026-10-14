package ca.dal.peerwork.posting.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record PostingSummaryDto(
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
        Instant createdAt) {}

package ca.dal.peerwork.application.dto;

import ca.dal.peerwork.tag.dto.TagDto;
import java.time.Instant;
import java.util.List;

public record ApplicationDto(
        Long id,
        Long postingId,
        String postingTitle,
        Long applicantId,
        String applicantName,
        String applicantEmail,
        String applicantDepartment,
        String applicantBio,
        List<TagDto> applicantInterests,
        String shortNote,
        String status,
        // US-15 AC3: the poster's contact, shown to the applicant only once accepted; null otherwise.
        String posterName,
        String posterEmail,
        Instant createdAt,
        Instant completedAt) {}

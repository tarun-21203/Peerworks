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
        Instant createdAt) {}

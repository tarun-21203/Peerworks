package ca.dal.peerwork.application.dto;

import java.time.Instant;

public record ApplicationDto(
        Long id,
        Long postingId,
        String postingTitle,
        Long applicantId,
        String applicantName,
        String applicantEmail,
        String applicantDepartment,
        String shortNote,
        String status,
        Instant createdAt) {}

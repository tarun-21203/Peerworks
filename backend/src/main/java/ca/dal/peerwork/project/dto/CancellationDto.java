package ca.dal.peerwork.project.dto;

import java.time.Instant;

/** US-38: an open cancellation request. requestedBy is POSTER or APPLICANT. */
public record CancellationDto(String requestedBy, String reason, Instant requestedAt) {}

package ca.dal.peerwork.project.dto;

import java.time.LocalDate;

/**
 * US-37: one row of My Projects. viewerRole is POSTER or APPLICANT; otherPersonName is whoever the
 * viewer works with; status is IN_PROGRESS, COMPLETED or CANCELLED; nextDueDate is the soonest open
 * milestone, otherwise the booking's due date, and null once the project is closed.
 */
public record ProjectSummaryDto(
        Long applicationId,
        Long postingId,
        String postingTitle,
        String viewerRole,
        String otherPersonName,
        String status,
        LocalDate nextDueDate) {}

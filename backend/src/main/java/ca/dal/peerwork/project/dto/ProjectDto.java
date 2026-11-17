package ca.dal.peerwork.project.dto;

import java.util.List;

/**
 * The project a poster and their accepted applicant share. viewerRole is POSTER or APPLICANT;
 * status is AWAITING_BOOKING, BOOKING_PROPOSED, IN_PROGRESS, IN_DISPUTE (US-42), COMPLETED or
 * CANCELLED; booking is the latest one, or null before the first; milestones (US-33) are the
 * confirmed booking's, soonest due first; cancellation (US-38) is the open request to cancel, or
 * null.
 */
public record ProjectDto(
        Long applicationId,
        Long postingId,
        String postingTitle,
        String posterName,
        String applicantName,
        String viewerRole,
        String status,
        BookingDto booking,
        List<MilestoneDto> milestones,
        CancellationDto cancellation) {}

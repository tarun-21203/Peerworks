package ca.dal.peerwork.project.dto;

/**
 * The project a poster and their accepted applicant share. viewerRole is POSTER or APPLICANT;
 * status is AWAITING_BOOKING, BOOKING_PROPOSED or IN_PROGRESS; booking is the latest one, or null
 * before the first.
 */
public record ProjectDto(
        Long applicationId,
        Long postingId,
        String postingTitle,
        String posterName,
        String applicantName,
        String viewerRole,
        String status,
        BookingDto booking) {}

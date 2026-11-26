package ca.dal.peerwork.admin.dto;

import ca.dal.peerwork.project.dto.MilestoneDto;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * US-47: a dispute as an administrator sees it. AC1: the project, both people and each side's
 * account (raisedByRole and respondedByRole are POSTER or APPLICANT; the response fields are null
 * until the other side adds one). The agreed scope, the milestones and whether the applicant has
 * payout details help the administrator decide. AC2: status is OPEN until decided, then RESOLVED
 * with the outcome (RELEASE or REFUND), the administrator's note and who decided when.
 */
public record AdminDisputeDto(
        Long bookingId,
        Long applicationId,
        Long postingId,
        String postingTitle,
        BigDecimal amount,
        String paymentStatus,
        String scope,
        LocalDate dueDate,
        DisputePartyDto poster,
        DisputePartyDto applicant,
        String raisedByRole,
        String reason,
        Instant raisedAt,
        String response,
        String respondedByRole,
        Instant respondedAt,
        boolean applicantHasPayoutDetails,
        List<MilestoneDto> milestones,
        String status,
        String outcome,
        String decisionNote,
        String decidedByName,
        Instant decidedAt) {}

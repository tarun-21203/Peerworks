package ca.dal.peerwork.project.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/**
 * US-32: the agreed work the poster sends to the applicant they accepted. US-42: when a dispute
 * is open, disputeReason and disputeRaisedByRole name it and who raised it; disputeResponse and
 * disputeRespondedByRole carry the other side's account once they add it. All four are null when
 * no dispute is open; the two timestamps are null until their side of the dispute is recorded.
 * US-47: once an administrator decides, disputeOutcome (RELEASE or REFUND), the note and the time
 * show the decision to both students; the dispute's reason and response stay as its record.
 */
public record BookingDto(
        Long id,
        String scope,
        LocalDate dueDate,
        BigDecimal amount,
        String status,
        Instant createdAt,
        String disputeReason,
        String disputeRaisedByRole,
        Instant disputeRaisedAt,
        String disputeResponse,
        String disputeRespondedByRole,
        Instant disputeRespondedAt,
        String disputeOutcome,
        String disputeDecisionNote,
        Instant disputeDecidedAt) {}

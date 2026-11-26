package ca.dal.peerwork.project;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

/** US-32: the agreed work between a poster and the applicant they accepted. */
@Entity
@Table(name = "bookings")
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String scope;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    /** Null when the two are not paying through PeerWork. */
    @Column(precision = 10, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BookingStatus status = BookingStatus.PROPOSED;

    /** US-42: who raised the dispute, and the short reason they gave. Null when no dispute is open. */
    @Column(name = "dispute_raised_by")
    private Long disputeRaisedBy;

    @Column(name = "dispute_reason", length = 500)
    private String disputeReason;

    @Column(name = "dispute_raised_at")
    private Instant disputeRaisedAt;

    /** US-42 AC2: the other side's account of the dispute. Null until they add it. */
    @Column(name = "dispute_response", length = 500)
    private String disputeResponse;

    @Column(name = "dispute_responded_by")
    private Long disputeRespondedBy;

    @Column(name = "dispute_responded_at")
    private Instant disputeRespondedAt;

    /** US-47: the administrator's decision on the dispute. All null until it is decided. */
    @Enumerated(EnumType.STRING)
    @Column(name = "dispute_outcome", length = 20)
    private DisputeOutcome disputeOutcome;

    @Column(name = "dispute_decision_note", length = 500)
    private String disputeDecisionNote;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "dispute_decided_by")
    private User disputeDecidedBy;

    @Column(name = "dispute_decided_at")
    private Instant disputeDecidedAt;

    /** US-38: who asked to cancel, why and when; all null when no request is open. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cancel_requested_by")
    private User cancelRequestedBy;

    @Column(name = "cancel_reason", length = 500)
    private String cancelReason;

    @Column(name = "cancel_requested_at")
    private Instant cancelRequestedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Booking() {}

    public Booking(Application application, String scope, LocalDate dueDate, BigDecimal amount) {
        this.application = application;
        this.scope = scope;
        this.dueDate = dueDate;
        this.amount = amount;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public Application getApplication() {
        return application;
    }

    public String getScope() {
        return scope;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public BookingStatus getStatus() {
        return status;
    }

    public void setStatus(BookingStatus status) {
        this.status = status;
    }

    public Long getDisputeRaisedBy() {
        return disputeRaisedBy;
    }

    public void setDisputeRaisedBy(Long disputeRaisedBy) {
        this.disputeRaisedBy = disputeRaisedBy;
    }

    public String getDisputeReason() {
        return disputeReason;
    }

    public void setDisputeReason(String disputeReason) {
        this.disputeReason = disputeReason;
    }

    public Instant getDisputeRaisedAt() {
        return disputeRaisedAt;
    }

    public void setDisputeRaisedAt(Instant disputeRaisedAt) {
        this.disputeRaisedAt = disputeRaisedAt;
    }

    public String getDisputeResponse() {
        return disputeResponse;
    }

    public void setDisputeResponse(String disputeResponse) {
        this.disputeResponse = disputeResponse;
    }

    public Long getDisputeRespondedBy() {
        return disputeRespondedBy;
    }

    public void setDisputeRespondedBy(Long disputeRespondedBy) {
        this.disputeRespondedBy = disputeRespondedBy;
    }

    public Instant getDisputeRespondedAt() {
        return disputeRespondedAt;
    }

    public void setDisputeRespondedAt(Instant disputeRespondedAt) {
        this.disputeRespondedAt = disputeRespondedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public User getCancelRequestedBy() {
        return cancelRequestedBy;
    }

    public String getCancelReason() {
        return cancelReason;
    }

    public Instant getCancelRequestedAt() {
        return cancelRequestedAt;
    }

    public boolean hasCancellationRequest() {
        return cancelRequestedBy != null;
    }

    /** US-38 AC1: one person asks to cancel; the other is asked to agree. */
    public void requestCancellation(User requester, String reason) {
        this.cancelRequestedBy = requester;
        this.cancelReason = reason;
        this.cancelRequestedAt = Instant.now();
    }

    /** US-38: the request is answered, so it is no longer open. */
    public void clearCancellationRequest() {
        this.cancelRequestedBy = null;
        this.cancelReason = null;
        this.cancelRequestedAt = null;
    }

    public DisputeOutcome getDisputeOutcome() {
        return disputeOutcome;
    }

    public String getDisputeDecisionNote() {
        return disputeDecisionNote;
    }

    public User getDisputeDecidedBy() {
        return disputeDecidedBy;
    }

    public Instant getDisputeDecidedAt() {
        return disputeDecidedAt;
    }

    public boolean isDisputeDecided() {
        return disputeOutcome != null;
    }

    /**
     * US-47 AC2: an administrator decides the open dispute and it closes. A release completes the
     * project and a refund cancels it; any request to cancel left open is no longer needed. The
     * dispute's reason and response stay as the record of what was decided.
     */
    public void decideDispute(DisputeOutcome outcome, String note, User administrator) {
        this.status = outcome == DisputeOutcome.RELEASE ? BookingStatus.COMPLETED : BookingStatus.CANCELLED;
        this.disputeOutcome = outcome;
        this.disputeDecisionNote = note;
        this.disputeDecidedBy = administrator;
        this.disputeDecidedAt = Instant.now();
        clearCancellationRequest();
    }
}

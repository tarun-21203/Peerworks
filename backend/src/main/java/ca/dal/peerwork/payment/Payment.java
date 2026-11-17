package ca.dal.peerwork.payment;

import ca.dal.peerwork.application.Application;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

/**
 * One escrow record per accepted application (US-39). The poster pays the
 * posting's compensation up front; PeerWork holds it until the work is
 * done. Only the last four card digits are kept, never the full number.
 */
@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false, unique = true)
    private Application application;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentStatus status = PaymentStatus.HELD;

    @Column(name = "gateway_reference", nullable = false)
    private String gatewayReference;

    @Column(name = "card_last4", nullable = false, length = 4, columnDefinition = "CHAR(4)")
    private String cardLast4;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Payment() {}

    public Payment(Application application, BigDecimal amount, String gatewayReference, String cardLast4) {
        this.application = application;
        this.amount = amount;
        this.status = PaymentStatus.HELD;
        this.gatewayReference = gatewayReference;
        this.cardLast4 = cardLast4;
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

    /** US-38: the held amount goes back to the poster. */
    public void refund() {
        this.status = PaymentStatus.REFUNDED;
    }

    public Long getId() {
        return id;
    }

    public Application getApplication() {
        return application;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public PaymentStatus getStatus() {
        return status;
    }

    /** US-41: the poster marks the project complete and the held amount is released. */
    public void release() {
        this.status = PaymentStatus.RELEASED;
    }

    public String getGatewayReference() {
        return gatewayReference;
    }

    public String getCardLast4() {
        return cardLast4;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

package ca.dal.peerwork.payment;

import ca.dal.peerwork.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * One payout record per user (US-40). A student sets up a bank account so a
 * confirmed booking can be paid out. Only the last four account digits are
 * kept, never the full number; saving again replaces the stored details.
 */
@Entity
@Table(name = "payout_details")
public class PayoutDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Column(name = "account_holder_name", nullable = false, length = 100)
    private String accountHolderName;

    @Column(name = "bank_name", nullable = false, length = 100)
    private String bankName;

    @Column(name = "account_last4", nullable = false, length = 4, columnDefinition = "CHAR(4)")
    private String accountLast4;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PayoutDetails() {}

    public PayoutDetails(User user, String accountHolderName, String bankName, String accountLast4) {
        this.user = user;
        this.accountHolderName = accountHolderName;
        this.bankName = bankName;
        this.accountLast4 = accountLast4;
    }

    /** Saving again replaces the stored details for the same user. */
    public void update(String accountHolderName, String bankName, String accountLast4) {
        this.accountHolderName = accountHolderName;
        this.bankName = bankName;
        this.accountLast4 = accountLast4;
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

    public User getUser() {
        return user;
    }

    public String getAccountHolderName() {
        return accountHolderName;
    }

    public String getBankName() {
        return bankName;
    }

    public String getAccountLast4() {
        return accountLast4;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}

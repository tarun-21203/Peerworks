package ca.dal.peerwork.tag;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Row in {@code user_interests}: links a user to one interest tag. */
@Entity
@Table(name = "user_interests")
public class UserInterest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(optional = false)
    @JoinColumn(name = "interest_id")
    private Interest interest;

    protected UserInterest() {}

    public UserInterest(Long userId, Interest interest) {
        this.userId = userId;
        this.interest = interest;
    }

    public Interest getInterest() {
        return interest;
    }
}

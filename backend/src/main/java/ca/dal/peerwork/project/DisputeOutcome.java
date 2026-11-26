package ca.dal.peerwork.project;

/**
 * US-47 AC2: where an administrator sends the held payment of a disputed project. RELEASE pays
 * the applicant and completes the project; REFUND returns it to the poster and cancels it.
 */
public enum DisputeOutcome {
    RELEASE,
    REFUND
}

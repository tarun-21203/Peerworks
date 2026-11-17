package ca.dal.peerwork.project;

/**
 * US-32: a booking waits for the accepted applicant's answer, then is confirmed or declined.
 * US-42: a confirmed booking becomes IN_DISPUTE when either party raises a dispute about its
 * held payment; the payment stays held until an administrator decides (US-47).
 * A confirmed booking ends as COMPLETED (US-36) or CANCELLED (US-38).
 */
public enum BookingStatus {
    PROPOSED,
    CONFIRMED,
    DECLINED,
    IN_DISPUTE,
    COMPLETED,
    CANCELLED
}

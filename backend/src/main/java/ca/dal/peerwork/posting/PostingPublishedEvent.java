package ca.dal.peerwork.posting;

/**
 * Raised when a new posting goes live, i.e. it is saved as OPEN (US-21).
 * Carries only the id; listeners load the posting they need.
 */
public record PostingPublishedEvent(Long postingId) {}

package ca.dal.peerwork.project;

/**
 * US-33: a milestone is to do until the accepted applicant marks it done for the poster to check
 * (US-34); the poster then confirms it complete or sends it back to do (US-35). A project can be
 * completed once every milestone is complete (US-36).
 */
public enum MilestoneStatus {
    TO_DO,
    AWAITING_CONFIRMATION,
    COMPLETE
}

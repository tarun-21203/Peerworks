-- Migration V22 (US-47): an administrator decides an open dispute (V17).
-- The outcome is RELEASE (the held payment goes to the applicant) or REFUND
-- (it goes back to the poster); the note is the administrator's short reason,
-- shown to both students. All four are null until the dispute is decided.
-- The dispute's reason and response stay, so the decision keeps its record.

ALTER TABLE bookings ADD COLUMN dispute_outcome VARCHAR(20) NULL;
ALTER TABLE bookings ADD COLUMN dispute_decision_note VARCHAR(500) NULL;
ALTER TABLE bookings ADD COLUMN dispute_decided_by BIGINT NULL;
ALTER TABLE bookings ADD COLUMN dispute_decided_at TIMESTAMP NULL;
ALTER TABLE bookings ADD CONSTRAINT fk_bookings_dispute_decided_by
    FOREIGN KEY (dispute_decided_by) REFERENCES users (id) ON DELETE SET NULL;

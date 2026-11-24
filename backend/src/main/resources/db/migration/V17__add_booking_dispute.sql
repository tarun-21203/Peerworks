-- Migration V17 (US-42): a dispute about a held payment, on a confirmed booking.
-- Either party raises it with a short reason; the other adds their own account.
-- All six are null when no dispute is open. The payment stays held (AC3), so no
-- payment column changes here. V16 is the open US-38 cancellation migration.
-- Column shapes mirror V16's cancellation request (user id, VARCHAR(500), TIMESTAMP).

ALTER TABLE bookings ADD COLUMN dispute_raised_by BIGINT NULL;
ALTER TABLE bookings ADD COLUMN dispute_reason VARCHAR(500) NULL;
ALTER TABLE bookings ADD COLUMN dispute_raised_at TIMESTAMP NULL;
ALTER TABLE bookings ADD COLUMN dispute_response VARCHAR(500) NULL;
ALTER TABLE bookings ADD COLUMN dispute_responded_by BIGINT NULL;
ALTER TABLE bookings ADD COLUMN dispute_responded_at TIMESTAMP NULL;
ALTER TABLE bookings ADD CONSTRAINT fk_bookings_dispute_raised_by
    FOREIGN KEY (dispute_raised_by) REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE bookings ADD CONSTRAINT fk_bookings_dispute_responded_by
    FOREIGN KEY (dispute_responded_by) REFERENCES users (id) ON DELETE SET NULL;

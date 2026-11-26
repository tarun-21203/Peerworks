-- Migration V16 (US-38): a cancellation request on a confirmed booking.
-- Either person asks with a short reason; the other agrees (the booking becomes
-- CANCELLED) or declines (the request is cleared). All three are null when no
-- request is open. Booking status also gains COMPLETED (US-36) and CANCELLED;
-- status is a VARCHAR, so those need no change here.

ALTER TABLE bookings ADD COLUMN cancel_requested_by BIGINT NULL;
ALTER TABLE bookings ADD COLUMN cancel_reason VARCHAR(500) NULL;
ALTER TABLE bookings ADD COLUMN cancel_requested_at TIMESTAMP NULL;
ALTER TABLE bookings ADD CONSTRAINT fk_bookings_cancel_requested_by
    FOREIGN KEY (cancel_requested_by) REFERENCES users (id) ON DELETE SET NULL;

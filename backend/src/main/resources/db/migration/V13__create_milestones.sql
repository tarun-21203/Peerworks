-- Migration V13 (US-33): the steps a confirmed booking is broken into, each with a due date.
-- status is TO_DO until the accepted applicant marks it done (AWAITING_CONFIRMATION, US-34).

CREATE TABLE milestones (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_milestones_booking FOREIGN KEY (booking_id)
        REFERENCES bookings (id) ON DELETE CASCADE
);

CREATE INDEX idx_milestones_booking_due ON milestones (booking_id, due_date);

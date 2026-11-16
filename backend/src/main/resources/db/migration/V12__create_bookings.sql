-- Migration V12 (US-32): the work a poster and their accepted applicant agree on.
-- One row per proposal, so a declined booking stays on record when the poster sends
-- a new one. amount is null when they are not paying through PeerWork.
-- (V11 is taken by the US-39 payments branch.)

CREATE TABLE bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    scope TEXT NOT NULL,
    due_date DATE NOT NULL,
    amount DECIMAL(10, 2) NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_bookings_application FOREIGN KEY (application_id)
        REFERENCES applications (id) ON DELETE CASCADE
);

CREATE INDEX idx_bookings_application ON bookings (application_id);

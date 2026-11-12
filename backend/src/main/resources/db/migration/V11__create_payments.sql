-- Migration V11 (US-39): escrow payments, one per accepted application.
-- The poster pays the posting's compensation up front and PeerWork holds it
-- until the work is done. Payments are simulated: no real money moves and
-- no external service is called. Only the last four card digits are kept.

CREATE TABLE payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL UNIQUE,
    amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL,
    gateway_reference VARCHAR(100) NOT NULL,
    card_last4 CHAR(4) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_payments_application FOREIGN KEY (application_id)
        REFERENCES applications (id) ON DELETE CASCADE
);

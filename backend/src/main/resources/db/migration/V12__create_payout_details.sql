-- Migration V12 (US-40): payout details, one row per user.
-- A student sets up a bank account so a confirmed booking can be paid
-- out. Only the last four account digits are kept, never the full number.

CREATE TABLE payout_details (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    account_holder_name VARCHAR(100) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    account_last4 CHAR(4) NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_payout_details_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

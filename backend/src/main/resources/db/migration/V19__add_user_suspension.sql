-- Migration V19 (US-46): an administrator can suspend a user and later
-- reinstate them. suspended_at is NULL for an active account; while it is
-- set the user cannot log in and their open postings leave the feed.
-- The reason is the short note the administrator gives when suspending,
-- and is cleared again on reinstatement.

ALTER TABLE users
    ADD COLUMN suspended_at TIMESTAMP NULL,
    ADD COLUMN suspension_reason VARCHAR(500) NULL;

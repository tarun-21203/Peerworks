ALTER TABLE postings
    ADD COLUMN removed_at TIMESTAMP NULL,
    ADD COLUMN removal_reason VARCHAR(500) NULL;

ALTER TABLE reviews
    ADD COLUMN removed_at TIMESTAMP NULL;

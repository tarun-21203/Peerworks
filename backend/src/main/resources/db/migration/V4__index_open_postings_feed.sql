CREATE INDEX idx_postings_status_created_at
    ON postings (status, created_at);

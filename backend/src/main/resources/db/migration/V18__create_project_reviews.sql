ALTER TABLE applications
    ADD COLUMN completed_at TIMESTAMP NULL;

UPDATE applications a
JOIN payments p ON p.application_id = a.id
SET a.completed_at = p.updated_at
WHERE p.status = 'RELEASED';

CREATE TABLE reviews (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT NOT NULL,
    reviewer_id BIGINT NOT NULL,
    reviewee_id BIGINT NOT NULL,
    rating INT NOT NULL,
    comment TEXT NULL,
    created_at TIMESTAMP NOT NULL,
    CONSTRAINT uq_reviews_application_reviewer UNIQUE (application_id, reviewer_id),
    CONSTRAINT ck_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_reviews_application FOREIGN KEY (application_id)
        REFERENCES applications (id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_reviewer FOREIGN KEY (reviewer_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_reviews_reviewee FOREIGN KEY (reviewee_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX idx_reviews_reviewee_created
    ON reviews (reviewee_id, created_at);

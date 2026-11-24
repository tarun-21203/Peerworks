-- Migration V16 (US-35): the poster confirms a milestone (status COMPLETE) or sends it back
-- to TO_DO with a short note the applicant can read. The note is cleared when it is marked done again.

ALTER TABLE milestones ADD COLUMN send_back_note VARCHAR(500) NULL;

-- One-time postings show compensation as a flat fee for the whole task.
-- "Interview Transcript Coding" was seeded with an hourly-looking 22.00 for
-- "12 hours total", so it read as "$22 flat"; store the total (12 x 22) instead.
UPDATE postings
SET compensation = 264.00
WHERE title = 'Interview Transcript Coding'
  AND commitment_type = 'ONE_TIME'
  AND compensation = 22.00;

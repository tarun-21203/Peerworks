-- Migration V9 (US-30): the last message the poster and the applicant have each read, so a
-- conversation can show as unread. Message ids, not times: MySQL keeps whole seconds only.

ALTER TABLE conversations ADD COLUMN poster_last_read_message_id BIGINT NULL;
ALTER TABLE conversations ADD COLUMN applicant_last_read_message_id BIGINT NULL;

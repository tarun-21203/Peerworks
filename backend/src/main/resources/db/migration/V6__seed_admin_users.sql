-- US-25: the two administrator accounts.
-- Admins are created only by this backend seed: registration always
-- assigns STUDENT (RegisterRequest has no role field), so nobody can
-- register as an admin. email_verified must be TRUE, otherwise the JWT
-- filter blocks the account everywhere except logout.
-- Passwords are stored as BCrypt hashes, never plaintext. INSERT IGNORE
-- keeps the migration safe if an address already exists.
INSERT IGNORE INTO users (name, email, password_hash, role, email_verified, created_at, updated_at)
VALUES
    ('Tarun Admin', 'tarun@dal.ca', '$2a$10$/smtAIeqhNfnoo84uTTfOum.dBoGpQO.yckpoCRo80G6AgHNTxLoq', 'ADMIN', TRUE, NOW(), NOW()),
    ('Chauhan Admin', 'chauhan@dal.ca', '$2a$10$X6zxhELTD9rNj/S.sNfw3uMJuSjNTOdiQIBvNYuDMe8ed9OXFzUkW', 'ADMIN', TRUE, NOW(), NOW());

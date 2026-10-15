-- Profile and tag schema (US-04, US-05, US-06).
-- Tables match feature/#US-11's V2 exactly; IF NOT EXISTS / INSERT IGNORE keep
-- this safe whichever branch reaches a database first. Numbered V5 to avoid
-- the V2-V4 versions already used on other branches.

CREATE TABLE IF NOT EXISTS profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    department VARCHAR(255) NULL,
    bio TEXT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_profiles_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS interests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_interests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    interest_id BIGINT NOT NULL,
    CONSTRAINT fk_user_interests_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_interests_interest FOREIGN KEY (interest_id)
        REFERENCES interests (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS user_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    CONSTRAINT fk_user_skills_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_skills_skill FOREIGN KEY (skill_id)
        REFERENCES skills (id) ON DELETE CASCADE
);

-- US-05 AC3: one shared tag list for profiles, postings and filters.
-- Interests cover the posting domains/categories already used in the app.
INSERT IGNORE INTO interests (name) VALUES
    ('Software'), ('Web Development'), ('Data Science'), ('Design'),
    ('Tutoring'), ('Research'), ('Moving Help'), ('Study Partner');

INSERT IGNORE INTO skills (name) VALUES
    ('Java'), ('JavaScript'), ('TypeScript'), ('Python'), ('React'),
    ('SQL'), ('Figma'), ('Algorithms'), ('Data Analysis'), ('Technical Writing');

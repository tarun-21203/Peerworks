-- Migration V2: Add profiles, postings, applications, notifications, skills, and interests.
-- Implements database schema from SmartHaul / PeerWork Architecture specifications.

CREATE TABLE profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    department VARCHAR(255) NULL,
    bio TEXT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_profiles_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE postings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    poster_id BIGINT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    skill_needed VARCHAR(255) NULL,
    domain VARCHAR(100) NOT NULL,
    time_commitment VARCHAR(100) NOT NULL,
    commitment_type VARCHAR(50) NOT NULL,
    compensation DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_postings_poster FOREIGN KEY (poster_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    posting_id BIGINT NOT NULL,
    applicant_id BIGINT NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_applications_posting FOREIGN KEY (posting_id)
        REFERENCES postings (id) ON DELETE CASCADE,
    CONSTRAINT fk_applications_applicant FOREIGN KEY (applicant_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    related_id BIGINT NULL,
    created_at TIMESTAMP NOT NULL,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE interests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE user_interests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    interest_id BIGINT NOT NULL,
    CONSTRAINT fk_user_interests_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_interests_interest FOREIGN KEY (interest_id)
        REFERENCES interests (id) ON DELETE CASCADE
);

CREATE TABLE skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE user_skills (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    CONSTRAINT fk_user_skills_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_skills_skill FOREIGN KEY (skill_id)
        REFERENCES skills (id) ON DELETE CASCADE
);

-- Seed initial users, profiles and postings matching the design mockup:
INSERT INTO users (name, email, password_hash, role, email_verified, created_at, updated_at)
VALUES
    ('Sarah Chen', 'sarah.chen@dal.ca', '$2a$10$e8Nskg5YmN9r/s4j4qgqhe0k4cK5Wd1KzV9j6G31N3PjN.pWc2lGy', 'STUDENT', TRUE, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
    ('Priya Nair', 'priya.nair@dal.ca', '$2a$10$e8Nskg5YmN9r/s4j4qgqhe0k4cK5Wd1KzV9j6G31N3PjN.pWc2lGy', 'STUDENT', TRUE, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
    ('Daniel Okafor', 'daniel.okafor@dal.ca', '$2a$10$e8Nskg5YmN9r/s4j4qgqhe0k4cK5Wd1KzV9j6G31N3PjN.pWc2lGy', 'STUDENT', TRUE, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
    ('Meera Joshi', 'meera.joshi@dal.ca', '$2a$10$e8Nskg5YmN9r/s4j4qgqhe0k4cK5Wd1KzV9j6G31N3PjN.pWc2lGy', 'STUDENT', TRUE, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
    ('Liam Fraser', 'liam.fraser@dal.ca', '$2a$10$e8Nskg5YmN9r/s4j4qgqhe0k4cK5Wd1KzV9j6G31N3PjN.pWc2lGy', 'STUDENT', TRUE, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY);

INSERT INTO profiles (user_id, department, bio, created_at, updated_at)
SELECT id, 'Computer Science', 'Undergraduate CS student at Dalhousie.', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY FROM users WHERE email = 'sarah.chen@dal.ca';

INSERT INTO profiles (user_id, department, bio, created_at, updated_at)
SELECT id, 'Data Science', 'Graduate researcher in data analytics.', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY FROM users WHERE email = 'priya.nair@dal.ca';

INSERT INTO profiles (user_id, department, bio, created_at, updated_at)
SELECT id, 'Design', 'Digital media and UX designer.', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY FROM users WHERE email = 'daniel.okafor@dal.ca';

INSERT INTO profiles (user_id, department, bio, created_at, updated_at)
SELECT id, 'Computer Science', 'TA and study group mentor.', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY FROM users WHERE email = 'meera.joshi@dal.ca';

INSERT INTO profiles (user_id, department, bio, created_at, updated_at)
SELECT id, 'Research', 'Interdisciplinary research coordinator.', NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY FROM users WHERE email = 'liam.fraser@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Website Development Help',
    'I am building a responsive website for a student club and need help turning the Figma designs into React components. You should be comfortable with hooks, routing and basic accessibility. We meet twice a week on campus or on Teams.',
    'React',
    'Software',
    '10 hrs/week',
    'PART_TIME',
    20.00,
    'OPEN',
    NOW() - INTERVAL 2 DAY,
    NOW() - INTERVAL 2 DAY
FROM users WHERE email = 'sarah.chen@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Data Analysis Project',
    'We are analyzing survey responses for a university sustainability project. Need someone familiar with Python and pandas to clean data and generate descriptive summaries.',
    'Python',
    'Data Science',
    '5 hrs/week',
    'PART_TIME',
    25.00,
    'OPEN',
    NOW() - INTERVAL 3 DAY,
    NOW() - INTERVAL 3 DAY
FROM users WHERE email = 'priya.nair@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'UI/UX Design Assistance',
    'Looking for a student designer to create wireframes and UI components for a peer mentoring mobile web app. Must be comfortable in Figma.',
    'Figma',
    'Design',
    '8 hrs/week',
    'PART_TIME',
    18.00,
    'OPEN',
    NOW() - INTERVAL 5 DAY,
    NOW() - INTERVAL 5 DAY
FROM users WHERE email = 'daniel.okafor@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Algorithms Study Group Tutor',
    'Seeking an experienced upper-year tutor to facilitate problem-solving sessions on dynamic programming, graph algorithms, and runtime complexity.',
    'Algorithms',
    'Tutoring',
    '3 hrs/week',
    'FLEXIBLE',
    30.00,
    'OPEN',
    NOW() - INTERVAL 7 DAY,
    NOW() - INTERVAL 7 DAY
FROM users WHERE email = 'meera.joshi@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Interview Transcript Coding',
    'Need help reviewing and coding qualitative interview transcripts for academic research study on student work-life balance.',
    'Qualitative Analysis',
    'Research',
    '12 hours total',
    'ONE_TIME',
    22.00,
    'OPEN',
    NOW() - INTERVAL 7 DAY,
    NOW() - INTERVAL 7 DAY
FROM users WHERE email = 'liam.fraser@dal.ca';

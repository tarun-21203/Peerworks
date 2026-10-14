-- Seed extra postings for testing
INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Mobile App Prototype',
    'Need a student with React Native experience to build a clickable prototype for a campus event discovery app.',
    'React Native',
    'Software',
    '6 hrs/week',
    'FLEXIBLE',
    22.50,
    'OPEN',
    NOW() - INTERVAL 1 DAY,
    NOW() - INTERVAL 1 DAY
FROM users WHERE email = 'sarah.chen@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Campus Survey Analysis',
    'Analyzing student satisfaction survey data using R and ggplot. Looking for visualizations and brief reports.',
    'R / ggplot',
    'Data Science',
    '4 hrs/week',
    'PART_TIME',
    20.00,
    'OPEN',
    NOW() - INTERVAL 2 DAY,
    NOW() - INTERVAL 2 DAY
FROM users WHERE email = 'priya.nair@dal.ca';

INSERT INTO postings (poster_id, title, description, skill_needed, domain, time_commitment, commitment_type, compensation, status, created_at, updated_at)
SELECT id,
    'Brand Guidelines Design',
    'Creating a visual identity and brand guidelines document for a new student-led nonprofit initiative.',
    'Brand Design',
    'Design',
    'One-time project',
    'ONE_TIME',
    200.00,
    'OPEN',
    NOW() - INTERVAL 4 DAY,
    NOW() - INTERVAL 4 DAY
FROM users WHERE email = 'daniel.okafor@dal.ca';

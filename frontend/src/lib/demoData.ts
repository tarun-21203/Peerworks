/**
 * Demo data matching the Figma screens. Fictional sample content used
 * until the postings / applications / profile backends exist.
 * (Auth screens use the real backend; these screens are UI-only for now.)
 */

export type Posting = {
  id: string;
  title: string;
  poster: string;
  posterInitials: string;
  posterProgram: string;
  postedAgo: string;
  duration: string;
  pricePerHour: number;
  estimatedHours: number;
  deadline: string;
  location: string;
  category: string;
  commitment: string;
  description: string;
  requirements: string[];
  iconTint: string;
  icon: string;
  status?: 'open' | 'filled';
  applicants?: number;
  awaitingReview?: number;
};

export const postings: Posting[] = [
  {
    id: '1',
    title: 'Help building a personal portfolio website',
    poster: 'Aarav P.',
    posterInitials: 'AP',
    posterProgram: 'Computer Science, 3rd year',
    postedAgo: '2h ago',
    duration: '4–6 hours',
    pricePerHour: 20,
    estimatedHours: 5,
    deadline: 'Oct 20, 2026',
    location: 'Remote',
    category: 'Web Development',
    commitment: 'One-time',
    description:
      'I need help building a clean, responsive portfolio website to showcase my class projects and resume. The site should have a home page, a projects gallery, and a contact section. I already have the content and a rough layout in mind — I need someone to turn it into a working site.',
    requirements: [
      'Experience with HTML, CSS, and JavaScript (React is a bonus)',
      'Available for a quick call to discuss the layout',
      'Share a link to a past website or project',
      'Finished by Oct 20, 2026',
    ],
    iconTint: '#E0E7FF',
    icon: '💻',
    status: 'open',
    applicants: 2,
    awaitingReview: 2,
  },
  {
    id: '2',
    title: 'Help moving boxes to a new apartment',
    poster: 'Sara M.',
    posterInitials: 'SM',
    posterProgram: 'Psychology, 2nd year',
    postedAgo: '5h ago',
    duration: '2–3 hours',
    pricePerHour: 18,
    estimatedHours: 3,
    deadline: 'Oct 16, 2026',
    location: 'Halifax, NS',
    category: 'Moving Help',
    commitment: 'One-time',
    description:
      'Moving to a new apartment near campus and need a hand carrying boxes and a couple of small furniture pieces. Everything is packed and labelled. Two people would be ideal.',
    requirements: [
      'Able to lift boxes and light furniture',
      'Available on Oct 16 in the afternoon',
      'Meet at the current apartment lobby',
    ],
    iconTint: '#EDE9FE',
    icon: '📦',
    status: 'open',
    applicants: 1,
    awaitingReview: 1,
  },
  {
    id: '3',
    title: 'Statistics tutoring for midterms',
    poster: 'James K.',
    posterInitials: 'JK',
    posterProgram: 'Economics, 3rd year',
    postedAgo: '1d ago',
    duration: '1–2 hours / session',
    pricePerHour: 25,
    estimatedHours: 4,
    deadline: 'Oct 24, 2026',
    location: 'Killam Library',
    category: 'Tutoring',
    commitment: 'Recurring',
    description:
      'Looking for a statistics tutor to help me prepare for midterms — hypothesis testing, regression, and confidence intervals. Prefer in-person sessions at the library, 2 sessions a week.',
    requirements: [
      'Strong grasp of introductory statistics',
      'Comfortable explaining concepts with examples',
      'Available weekday evenings',
    ],
    iconTint: '#FFEDD5',
    icon: '📊',
    status: 'open',
  },
  {
    id: '4',
    title: 'Lab partner for biology practicals',
    poster: 'Emily R.',
    posterInitials: 'ER',
    posterProgram: 'Biology, 2nd year',
    postedAgo: '1d ago',
    duration: '3 hours / week',
    pricePerHour: 15,
    estimatedHours: 6,
    deadline: 'Oct 30, 2026',
    location: 'Life Sciences Centre',
    category: 'Study Partner',
    commitment: 'Recurring',
    description:
      'Looking for a reliable lab partner for weekly biology practicals. We will share prep work, split lab reports, and study together before quizzes.',
    requirements: [
      'Enrolled in the same biology practical section',
      'Reliable and good at keeping notes',
      'Available Thursday afternoons',
    ],
    iconTint: '#DCFCE7',
    icon: '🔬',
    status: 'open',
  },
  {
    id: '5',
    title: 'Logo and poster design for a club event',
    poster: 'Omar F.',
    posterInitials: 'OF',
    posterProgram: 'Design, 4th year',
    postedAgo: '2d ago',
    duration: 'About a week',
    pricePerHour: 22,
    estimatedHours: 8,
    deadline: 'Oct 28, 2026',
    location: 'Remote',
    category: 'Design',
    commitment: 'One-time',
    description:
      'Our student club is hosting a cultural night and needs a logo plus a promotional poster. We have the event theme and colours picked — you bring the design. Final files in PNG and PDF.',
    requirements: [
      'Experience with Figma or Illustrator',
      'Share a portfolio or past poster work',
      'Two rounds of revisions included',
      'Finished by Oct 28, 2026',
    ],
    iconTint: '#FEF9C3',
    icon: '🎨',
    status: 'open',
  },
];

export type Application = {
  id: string;
  postingId: string;
  status: 'pending' | 'accepted' | 'declined';
  appliedDate: string;
};

export const applications: Application[] = [
  { id: 'a1', postingId: '3', status: 'pending', appliedDate: 'Oct 10, 2026' },
  { id: 'a2', postingId: '5', status: 'accepted', appliedDate: 'Oct 8, 2026' },
  { id: 'a3', postingId: '2', status: 'declined', appliedDate: 'Oct 5, 2026' },
];

export type Notification = {
  id: string;
  icon: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
};

export const notifications: Notification[] = [
  {
    id: 'n1',
    icon: '📋',
    title: 'New applicant on your posting',
    detail: 'Sara M. applied to "Help moving boxes to a new apartment".',
    time: '10 min ago',
    unread: true,
  },
  {
    id: 'n2',
    icon: '✅',
    title: 'Your application was accepted',
    detail: 'Omar F. accepted your application for "Logo and poster design".',
    time: '1h ago',
    unread: true,
  },
  {
    id: 'n3',
    icon: '❌',
    title: 'Your application was declined',
    detail: 'Your application for "Help moving boxes" was declined.',
    time: 'Yesterday',
    unread: false,
  },
  {
    id: 'n4',
    icon: '💼',
    title: 'New posting matches your interests',
    detail: 'A new Web Development posting was added near you.',
    time: '2 days ago',
    unread: false,
  },
];

export const profile = {
  name: 'Alex Carter',
  program: 'Computer Science, 3rd year',
  email: 'alex.carter@dal.ca',
  initials: 'AC',
  about:
    'Third-year Computer Science student interested in web development, UI design, and helping fellow students. I enjoy building small projects and learning new tools.',
  interests: ['Web Development', 'Design', 'Tutoring'],
  skills: ['JavaScript', 'Python', 'React'],
  stats: [
    { label: 'Postings', value: 2 },
    { label: 'Applications', value: 3 },
    { label: 'Pending', value: 1 },
    { label: 'Accepted', value: 1 },
    { label: 'Declined', value: 1 },
  ],
};

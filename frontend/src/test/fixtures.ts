import type { UserDto } from '../lib/api';
import type { PostingDetail, PostingSummary } from '../types';

/** A signed-in student whose profile is complete; override any field per test. */
export function student(overrides: Partial<UserDto> = {}): UserDto {
  return {
    id: 1,
    name: 'Sam Lee',
    email: 'sam@dal.ca',
    role: 'STUDENT',
    emailVerified: true,
    profileComplete: true,
    ...overrides,
  };
}

/** An open posting as the feed lists it; override any field per test. */
export function postingSummary(overrides: Partial<PostingSummary> = {}): PostingSummary {
  return {
    id: 4,
    title: 'Calculus tutor',
    description: 'Weekly help with first-year calculus',
    skillNeeded: 'Calculus',
    domain: 'Tutoring',
    timeCommitment: '2 hours a week',
    commitmentType: 'PART_TIME',
    compensation: 25,
    status: 'OPEN',
    posterId: 2,
    posterName: 'Riya Shah',
    posterDepartment: 'Mathematics',
    createdAt: '2026-11-20T10:00:00Z',
    ...overrides,
  };
}

/** One posting as its detail page sees it; override any field per test. */
export function postingDetail(overrides: Partial<PostingDetail> = {}): PostingDetail {
  return {
    ...postingSummary(),
    posterEmail: null,
    hasApplied: false,
    isOwner: false,
    myApplicationId: null,
    ...overrides,
  };
}

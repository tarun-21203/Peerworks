import axios from 'axios';
import api from './api';
import { LIMITS, firstError, maxLengthError, requiredError } from './validation';

export interface Tag {
  id: number;
  name: string;
}

export interface TagOptions {
  interests: Tag[];
  skills: Tag[];
}

export interface Profile {
  name: string;
  email: string;
  department: string | null;
  bio: string | null;
  interests: Tag[];
  skills: Tag[];
  active: boolean;
}

export interface ProfileInput {
  name: string;
  department: string;
  bio: string;
  interestIds: number[];
  skillIds: number[];
}

/** The signed-in student's profile, or null if they have not created one yet. */
export async function fetchMyProfile(): Promise<Profile | null> {
  try {
    return (await api.get<Profile>('/profile/me')).data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export async function fetchTagOptions(): Promise<TagOptions> {
  return (await api.get<TagOptions>('/tags')).data;
}

/** Adds a custom tag to the shared list, or returns the existing one with that name. */
export async function addCustomTag(kind: keyof TagOptions, name: string): Promise<Tag> {
  return (await api.post<Tag>(`/tags/${kind}`, { name })).data;
}

/** Client-side copy of the backend rules for a custom tag name. Returns an error or ''. */
export function validateTagName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'Enter a tag name';
  if (trimmed.length > 50) return 'Tag name must be 50 characters or fewer';
  if (!/^[\p{L}\p{N} &+#./()'-]+$/u.test(trimmed)) {
    return "Use letters, numbers, spaces and & + # . / ( ) ' - only";
  }
  return '';
}

export async function createProfile(input: ProfileInput): Promise<Profile> {
  return (await api.post<Profile>('/profile', input)).data;
}

export async function updateProfile(input: ProfileInput): Promise<Profile> {
  return (await api.put<Profile>('/profile/me', input)).data;
}

/** Client-side copy of the backend rules (US-04 AC2, US-05 AC2, US-06 AC2). */
export function validateProfile(input: ProfileInput): Partial<Record<keyof ProfileInput, string>> {
  const errors: Partial<Record<keyof ProfileInput, string>> = {};
  const nameError = firstError(requiredError(input.name, 'Name is required'), maxLengthError(input.name, LIMITS.name, 'Name'));
  const departmentError = firstError(
    requiredError(input.department, 'Department is required'),
    maxLengthError(input.department, LIMITS.department, 'Department'),
  );
  if (nameError) errors.name = nameError;
  if (departmentError) errors.department = departmentError;
  if (input.interestIds.length === 0) errors.interestIds = 'Choose at least one interest tag';
  return errors;
}

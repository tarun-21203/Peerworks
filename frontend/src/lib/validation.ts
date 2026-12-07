/**
 * Browser-side copies of the server's validation rules. Each function returns the
 * message to show under the field, or '' when the value is fine, so a form can
 * refuse to send input the server would reject and say why next to the field.
 * The server checks the same rules again (see the backend request records).
 */

/** Column sizes and limits shared with the server. */
export const LIMITS = {
  name: 255,
  department: 255,
  title: 255,
  skill: 255,
  description: 5000,
  payoutText: 100,
  maxHours: 168,
} as const;

const MAX_MONEY = 99_999_999.99;
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 72;
const STRONG_PASSWORD_RULE =
  'Password must be at least 10 characters and contain an uppercase letter, a lowercase letter, a digit, and a special character';

/** The first non-empty message, so a field shows one problem at a time. */
export function firstError(...messages: string[]): string {
  return messages.find((message) => message !== '') ?? '';
}

export function requiredError(value: string, message: string): string {
  return value.trim() === '' ? message : '';
}

export function maxLengthError(value: string, max: number, label: string): string {
  return value.trim().length > max ? `${label} must be ${max} characters or fewer` : '';
}

/** Only Dal addresses can register (US-01); case and surrounding spaces do not matter. */
export function dalEmailError(value: string): string {
  const email = value.trim().toLowerCase();
  if (email === '') return 'Email is required';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return 'Enter a valid email address';
  if (!email.endsWith('@dal.ca')) return 'Use your @dal.ca email address';
  return '';
}

/** Same rule as the server's @StrongPassword: 10 to 72 characters with upper, lower, digit and symbol. */
export function strongPasswordError(value: string): string {
  if (value === '') return 'Password is required';
  const strong =
    value.length >= PASSWORD_MIN &&
    value.length <= PASSWORD_MAX &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9]/.test(value);
  return strong ? '' : STRONG_PASSWORD_RULE;
}

/** A whole number of hours from 1 to 168 (the hours in a week). */
export function hoursError(value: string): string {
  const hours = value.trim();
  if (hours === '') return 'Time commitment is required';
  if (!/^\d+$/.test(hours) || Number(hours) < 1 || Number(hours) > LIMITS.maxHours) {
    return 'Enter the hours as a number from 1 to 168';
  }
  return '';
}

/** The text the server stores: "10 hours/week", or "6 hours total" for a one-time job. */
export function timeCommitmentText(hours: string, commitmentType: string): string {
  const count = Number(hours.trim());
  const unit = count === 1 ? 'hour' : 'hours';
  return commitmentType === 'ONE_TIME' ? `${count} ${unit} total` : `${count} ${unit}/week`;
}

/** The hours in a stored time commitment, for editing; '' when it does not start with a number. */
export function hoursFromTimeCommitment(text: string): string {
  return /^\s*(\d+)/.exec(text)?.[1] ?? '';
}

/** A positive amount in dollars and cents that fits the server's DECIMAL(10, 2) column. */
export function moneyError(value: string, label: string): string {
  const amount = value.trim();
  if (amount === '') return `${label} is required`;
  if (!/^\d+(\.\d{1,2})?$/.test(amount)) return 'Enter an amount in dollars, e.g. 25 or 22.50';
  if (Number(amount) <= 0) return `${label} must be greater than 0`;
  if (Number(amount) > MAX_MONEY) return `${label} must be 99999999.99 or less`;
  return '';
}

/** A YYYY-MM-DD date that is today or later; `today` is the reader's local day. */
export function notPastDateError(value: string, today: string): string {
  if (value === '') return 'Due date is required';
  return value < today ? 'Due date cannot be in the past' : '';
}

/** MM/YY that has not passed: a card is valid through the end of its expiry month. */
export function cardExpiryError(value: string, now: Date = new Date()): string {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value.trim());
  if (!match) return 'Enter the expiry as MM/YY';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const expired = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  return expired ? 'This card has expired' : '';
}

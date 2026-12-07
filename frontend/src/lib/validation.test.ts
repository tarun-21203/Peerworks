import { describe, expect, it } from 'vitest';
import {
  cardExpiryError,
  dalEmailError,
  firstError,
  hoursError,
  maxLengthError,
  moneyError,
  notPastDateError,
  requiredError,
  strongPasswordError,
  timeCommitmentText,
  hoursFromTimeCommitment,
} from './validation';

// The browser-side copy of the server's rules, so a form can refuse bad input before sending it.
describe('validation rules', () => {
  it('requires a non-blank value', () => {
    expect(requiredError('  ', 'Title is required')).toBe('Title is required');
    expect(requiredError('Tutor', 'Title is required')).toBe('');
  });

  it('limits the length to what the database column holds', () => {
    expect(maxLengthError('x'.repeat(256), 255, 'Title')).toBe('Title must be 255 characters or fewer');
    expect(maxLengthError('x'.repeat(255), 255, 'Title')).toBe('');
  });

  it('returns the first error, or none', () => {
    expect(firstError('', 'Second', 'Third')).toBe('Second');
    expect(firstError('', '')).toBe('');
  });

  describe('dalEmailError', () => {
    it.each([
      ['', 'Email is required'],
      ['sam', 'Enter a valid email address'],
      ['sam@gmail.com', 'Use your @dal.ca email address'],
    ])('rejects %j', (email, message) => {
      expect(dalEmailError(email)).toBe(message);
    });

    it.each(['sam@dal.ca', ' SAM@DAL.CA '])('accepts %j', (email) => {
      expect(dalEmailError(email)).toBe('');
    });
  });

  describe('strongPasswordError', () => {
    const rule =
      'Password must be at least 10 characters and contain an uppercase letter, a lowercase letter, a digit, and a special character';

    it.each(['', 'Short1!', 'alllowercase1!', 'ALLUPPERCASE1!', 'NoDigitsHere!', 'NoSymbols123', 'A1!a'.repeat(19)])(
      'rejects %j',
      (password) => {
        expect(strongPasswordError(password)).toBe(password === '' ? 'Password is required' : rule);
      },
    );

    it('accepts a strong password', () => {
      expect(strongPasswordError('Str0ng!Pass1')).toBe('');
    });
  });

  describe('hoursError', () => {
    it.each(['', 'hiiq', '0', '169', '2.5', '-3', '1e2'])('rejects %j', (hours) => {
      expect(hoursError(hours)).not.toBe('');
    });

    it.each(['1', '10', '168'])('accepts %j', (hours) => {
      expect(hoursError(hours)).toBe('');
    });
  });

  // The stored text the server accepts: "10 hours/week", or "6 hours total" for a one-time job.
  it('turns hours into the stored time commitment', () => {
    expect(timeCommitmentText('10', 'PART_TIME')).toBe('10 hours/week');
    expect(timeCommitmentText('1', 'FLEXIBLE')).toBe('1 hour/week');
    expect(timeCommitmentText('6', 'ONE_TIME')).toBe('6 hours total');
  });

  it('reads the hours back from a stored time commitment', () => {
    expect(hoursFromTimeCommitment('10 hours/week')).toBe('10');
    expect(hoursFromTimeCommitment('6 hours total')).toBe('6');
    expect(hoursFromTimeCommitment('3 hrs/week')).toBe('3');
    expect(hoursFromTimeCommitment('One-time project')).toBe('');
  });

  describe('moneyError', () => {
    it.each([
      ['', 'Compensation is required'],
      ['abc', 'Enter an amount in dollars, e.g. 25 or 22.50'],
      ['0', 'Compensation must be greater than 0'],
      ['-5', 'Enter an amount in dollars, e.g. 25 or 22.50'],
      ['22.505', 'Enter an amount in dollars, e.g. 25 or 22.50'],
      ['100000000', 'Compensation must be 99999999.99 or less'],
    ])('rejects %j', (amount, message) => {
      expect(moneyError(amount, 'Compensation')).toBe(message);
    });

    it.each(['25', '22.5', '22.50', '99999999.99'])('accepts %j', (amount) => {
      expect(moneyError(amount, 'Compensation')).toBe('');
    });
  });

  describe('notPastDateError', () => {
    it('rejects a missing or past date and accepts today or later', () => {
      expect(notPastDateError('', '2026-12-07')).toBe('Due date is required');
      expect(notPastDateError('2026-12-06', '2026-12-07')).toBe('Due date cannot be in the past');
      expect(notPastDateError('2026-12-07', '2026-12-07')).toBe('');
      expect(notPastDateError('2027-01-01', '2026-12-07')).toBe('');
    });
  });

  describe('cardExpiryError', () => {
    const december2026 = new Date(2026, 11, 7);

    it.each([
      ['', 'Enter the expiry as MM/YY'],
      ['13/27', 'Enter the expiry as MM/YY'],
      ['1227', 'Enter the expiry as MM/YY'],
      ['11/26', 'This card has expired'],
    ])('rejects %j', (expiry, message) => {
      expect(cardExpiryError(expiry, december2026)).toBe(message);
    });

    // A card is valid through the end of its expiry month.
    it.each(['12/26', '01/27'])('accepts %j', (expiry) => {
      expect(cardExpiryError(expiry, december2026)).toBe('');
    });
  });
});

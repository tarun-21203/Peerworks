import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api, { accountSuspendedNotice, onAccountSuspended } from './api';
import { apiError, suspendedError } from '../test/apiErrors';

/** Answers every request with the given error instead of calling the network. */
function failWith(makeError: (config: InternalAxiosRequestConfig) => Error): AxiosAdapter {
  return (config) => Promise.reject(makeError(config));
}

describe('suspended account handling', () => {
  afterEach(() => onAccountSuspended(null));

  // US-46: any request from a suspended session reports the admin emails and the reason.
  it('tells the listener when a request finds the account suspended', async () => {
    const listener = vi.fn();
    onAccountSuspended(listener);

    await expect(
      api.get('/postings/my', { adapter: failWith((config) => suspendedError(['tarun@dal.ca'], config)) }),
    ).rejects.toBeDefined();

    expect(listener).toHaveBeenCalledWith({ adminEmails: ['tarun@dal.ca'], reason: 'Spam postings' });
  });

  it('ignores other 403 responses', async () => {
    const listener = vi.fn();
    onAccountSuspended(listener);

    await expect(
      api.get('/admin/users', { adapter: failWith((config) => apiError(403, { message: 'Forbidden' }, config)) }),
    ).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
  });

  // The login page shows its own popup for a suspended login.
  it('leaves a suspended login to the login page', async () => {
    const listener = vi.fn();
    onAccountSuspended(listener);

    await expect(
      api.post('/auth/login', {}, { adapter: failWith((config) => suspendedError(['tarun@dal.ca'], config)) }),
    ).rejects.toBeDefined();

    expect(listener).not.toHaveBeenCalled();
  });

  it('reads the admin emails and reason only from a suspended-account error', () => {
    expect(accountSuspendedNotice(suspendedError(['tarun@dal.ca']))).toEqual({
      adminEmails: ['tarun@dal.ca'],
      reason: 'Spam postings',
    });
    expect(accountSuspendedNotice(apiError(403, { message: 'Forbidden' }))).toBeNull();
    expect(accountSuspendedNotice(new Error('network'))).toBeNull();
  });

  it('gives a null reason when the error has none', () => {
    expect(accountSuspendedNotice(suspendedError(['tarun@dal.ca'], undefined, null))).toEqual({
      adminEmails: ['tarun@dal.ca'],
      reason: null,
    });
  });
});

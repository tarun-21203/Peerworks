import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import api, {
  TOKEN_STORAGE_KEY,
  accountSuspendedNotice,
  apiErrorMessage,
  fetchCurrentUser,
  forgotPassword,
  login,
  logout,
  onAccountSuspended,
  register,
  resendVerification,
  resetPassword,
  verifyEmail,
} from './api';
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

/** Answers every request with the given body, and records what was sent. */
function answerWith(data: unknown, sent: InternalAxiosRequestConfig[]): AxiosAdapter {
  return (config) => {
    sent.push(config);
    return Promise.resolve({ data, status: 200, statusText: 'OK', headers: {}, config });
  };
}

describe('auth requests', () => {
  const sent: InternalAxiosRequestConfig[] = [];

  beforeEach(() => {
    sent.length = 0;
    api.defaults.adapter = answerWith({ message: 'ok', accessToken: 't', user: { id: 1 } }, sent);
  });

  afterEach(() => {
    delete api.defaults.adapter;
    localStorage.clear();
  });

  function lastBody() {
    return JSON.parse(sent.at(-1)?.data ?? 'null');
  }

  it.each([
    ['register', () => register('Sam', 'sam@dal.ca', 'Pw!1'), '/auth/register', { name: 'Sam', email: 'sam@dal.ca', password: 'Pw!1' }],
    ['verifyEmail', () => verifyEmail('tok'), '/auth/verify', { token: 'tok' }],
    ['resendVerification', () => resendVerification('sam@dal.ca'), '/auth/resend-verification', { email: 'sam@dal.ca' }],
    ['forgotPassword', () => forgotPassword('sam@dal.ca'), '/auth/forgot-password', { email: 'sam@dal.ca' }],
    ['resetPassword', () => resetPassword('tok', 'Pw!1'), '/auth/reset-password', { token: 'tok', newPassword: 'Pw!1' }],
  ])('%s posts to %s and returns the message', async (_name, call, url, body) => {
    await expect(call()).resolves.toBe('ok');

    expect(sent[0].url).toBe(url);
    expect(lastBody()).toEqual(body);
  });

  it('logs in and returns the token and user', async () => {
    await expect(login('sam@dal.ca', 'Pw!1')).resolves.toEqual(
      expect.objectContaining({ accessToken: 't', user: { id: 1 } }),
    );
    expect(lastBody()).toEqual({ email: 'sam@dal.ca', password: 'Pw!1' });
  });

  it('reads the signed-in user', async () => {
    await fetchCurrentUser();

    expect(sent[0].url).toBe('/auth/me');
  });

  it('sends the stored token with every request', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');

    await fetchCurrentUser();

    expect(sent[0].headers.Authorization).toBe('Bearer jwt-123');
  });

  it('forgets the token on log out, even when the request fails', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'jwt-123');
    api.defaults.adapter = failWith((config) => apiError(500, {}, config));

    await expect(logout()).rejects.toBeDefined();

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  // A rejected token is dropped so the app falls back to the login page.
  it('drops the token when the API answers 401', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'expired');
    api.defaults.adapter = failWith((config) => apiError(401, {}, config));

    await expect(fetchCurrentUser()).rejects.toBeDefined();

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});

describe('apiErrorMessage', () => {
  it('uses the message the API sent', () => {
    expect(apiErrorMessage(apiError(400, { message: 'Title is required' }), 'Fallback')).toBe('Title is required');
  });

  it.each([
    ['an API error without a message', apiError(500, {})],
    ['an empty message', apiError(400, { message: '' })],
    ['a network failure', new Error('offline')],
  ])('falls back for %s', (_label, error) => {
    expect(apiErrorMessage(error, 'Fallback')).toBe('Fallback');
  });
});

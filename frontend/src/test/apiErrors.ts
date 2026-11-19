import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

/** An Axios error carrying the given HTTP status and JSON body, as the backend sends it. */
export function apiError(status: number, data: unknown, config?: InternalAxiosRequestConfig): AxiosError {
  const response = { status, data, statusText: '', headers: {}, config } as AxiosResponse;
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, response);
}

/** US-46: the 403 body the backend returns for a suspended account. */
export function suspendedError(
  adminEmails: string[],
  config?: InternalAxiosRequestConfig,
  reason: string | null = 'Spam postings',
): AxiosError {
  return apiError(
    403,
    {
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
      message: 'Your account has been suspended. Please contact admin.',
      adminEmails,
      reason,
    },
    config,
  );
}

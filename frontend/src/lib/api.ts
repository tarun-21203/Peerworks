import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'peerwork.token';

const api = axios.create({
  // Relative by default: the deployed app is served by Caddy on the same
  // origin, so /api/v1 works on every deploy target. VITE_API_BASE_URL
  // remains as an override (e.g. local dev against a remote API).
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

// Attach the JWT to every request when present.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the backend rejects the token, drop it so the app falls back to login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
    return Promise.reject(error);
  },
);

export interface UserDto {
  id: number;
  name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  emailVerified: boolean;
  profileComplete: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  user: UserDto;
}

export async function register(name: string, email: string, password: string): Promise<string> {
  const res = await api.post<{ message: string }>('/auth/register', { name, email, password });
  return res.data.message;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>('/auth/login', { email, password });
  return res.data;
}

export async function verifyEmail(token: string): Promise<string> {
  const res = await api.post<{ message: string }>('/auth/verify', { token });
  return res.data.message;
}

export async function resendVerification(email: string): Promise<string> {
  const res = await api.post<{ message: string }>('/auth/resend-verification', { email });
  return res.data.message;
}

export async function forgotPassword(email: string): Promise<string> {
  const res = await api.post<{ message: string }>('/auth/forgot-password', { email });
  return res.data.message;
}

export async function resetPassword(token: string, newPassword: string): Promise<string> {
  const res = await api.post<{ message: string }>('/auth/reset-password', { token, newPassword });
  return res.data.message;
}

export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export async function fetchCurrentUser(): Promise<UserDto> {
  const res = await api.get<UserDto>('/auth/me');
  return res.data;
}

export function googleSignInUrl(): string {
  // OAuth2 endpoints live at the app root on the same origin as the app,
  // so the browser goes through Caddy (or the Vite dev proxy) to the backend.
  // If VITE_API_BASE_URL is set, derive the origin from it instead.
  const origin = import.meta.env.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL.replace(/\/api\/v1\/?$/, '')
    : window.location.origin;
  return origin + '/oauth2/authorization/google';
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return fallback;
}

export default api;

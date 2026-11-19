import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  TOKEN_STORAGE_KEY,
  accountSuspendedEmails,
  fetchCurrentUser,
  login as apiLogin,
  logout as apiLogout,
  onAccountSuspended,
  register as apiRegister,
  type UserDto,
} from '../lib/api';

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  /**
   * US-46: set once the backend reports this session's account as
   * suspended; lists the administrators to contact. Null while active.
   */
  suspendedAdminEmails: string[] | null;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (name: string, email: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  /** Re-reads the signed-in user, e.g. after the profile changes. */
  refreshUser: () => Promise<UserDto>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** US-46: how often a signed-in session is checked for a suspension. */
const SESSION_CHECK_INTERVAL_MS = 5000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [suspendedAdminEmails, setSuspendedAdminEmails] = useState<string[] | null>(null);

  // US-46: any request can find the session suspended.
  useEffect(() => {
    onAccountSuspended(setSuspendedAdminEmails);
    return () => onAccountSuspended(null);
  }, []);

  // On load, validate any stored token against the backend (server is the
  // source of truth; revoked/expired tokens sign the user out).
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    fetchCurrentUser()
      .then(setUser)
      .catch((error: unknown) => {
        // US-46: a suspended session keeps its token so the popup's OK can
        // still log it out on the server.
        const adminEmails = accountSuspendedEmails(error);
        if (adminEmails) {
          setSuspendedAdminEmails(adminEmails);
        } else {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // US-46: a suspension should show as soon as possible, even on an idle
  // screen, so the session is checked every few seconds while signed in.
  // The response interceptor reports a suspension; other errors are left
  // to the screens that need them.
  const signedIn = user !== null;
  const suspended = suspendedAdminEmails !== null;
  useEffect(() => {
    if (!signedIn || suspended) return;
    const timer = window.setInterval(() => {
      fetchCurrentUser().catch(() => undefined);
    }, SESSION_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [signedIn, suspended]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiLogin(email, password);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    return apiRegister(name, email, password);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setUser(null);
      setSuspendedAdminEmails(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await fetchCurrentUser();
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({ user, loading, suspendedAdminEmails, login, register, logout, refreshUser }),
    [user, loading, suspendedAdminEmails, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AccountSuspendedDialog from '../components/AccountSuspendedDialog';
import { useAuth } from './AuthContext';

/**
 * US-46: when an administrator suspends a user who is logged in, the next
 * request reports it and this guard takes over. A signed-in user is sent
 * to their notifications, where the suspension notice is, behind a popup
 * that blocks the rest of the screen. OK logs the session out.
 */
export default function SuspendedSessionGuard() {
  const { user, suspendedNotice, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const suspended = suspendedNotice !== null;
  const signedIn = user !== null;

  useEffect(() => {
    if (suspended && signedIn && pathname !== '/notifications') {
      navigate('/notifications', { replace: true });
    }
  }, [suspended, signedIn, pathname, navigate]);

  if (!suspendedNotice) return null;

  const handleOk = async () => {
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  };

  return (
    <AccountSuspendedDialog
      open
      adminEmails={suspendedNotice.adminEmails}
      reason={suspendedNotice.reason}
      onClose={handleOk}
    />
  );
}

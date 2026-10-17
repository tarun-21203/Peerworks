import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

/**
 * US-04 AC3: browsing, posting and applying need an active profile. The flag
 * comes with the signed-in user and is refreshed when the profile is saved,
 * so a just-completed profile unlocks these pages immediately.
 */
export default function ProfileRequiredRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user?.profileComplete) {
    return <Navigate to="/profile/edit" replace state={{ incomplete: true }} />;
  }
  return <>{children}</>;
}

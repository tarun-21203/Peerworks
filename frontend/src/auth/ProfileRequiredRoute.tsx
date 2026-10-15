import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Box, CircularProgress } from '@mui/material';
import { fetchMyProfile } from '../lib/profileApi';

/**
 * US-04 AC3: browsing, posting and applying need an active profile. Checked
 * on every visit so a just-completed profile unlocks the page immediately.
 */
export default function ProfileRequiredRoute({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<boolean | null>(null);

  useEffect(() => {
    fetchMyProfile()
      .then((p) => setActive(p?.active ?? false))
      .catch(() => setActive(false));
  }, []);

  if (active === null) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!active) {
    return <Navigate to="/profile/edit" replace state={{ incomplete: true }} />;
  }
  return <>{children}</>;
}

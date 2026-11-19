import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  CircularProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { adminService, type AdminUser } from '../../services/adminService';
import { apiErrorMessage } from '../../lib/api';

/**
 * US-26 AC1: administrators see every registered user; opening a row opens that user.
 * US-46: suspended users are marked so they are easy to find and reinstate.
 */
export default function AdminUsersPage() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getUsers()
      .then(setUsers)
      .catch((e) => setError(apiErrorMessage(e, 'Could not load users. Please try again.')))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
        Users
      </Typography>
      <Typography sx={{ color: '#6B7280', mb: 3 }}>
        All registered users. Select a user to see their postings.
      </Typography>

      {loading ? (
        <CircularProgress size={28} />
      ) : error ? (
        <Typography sx={{ color: '#B91C1C' }}>{error}</Typography>
      ) : isMobile ? (
        // Cards on small screens: a five-column table would only fit by
        // scrolling sideways, so each user gets a stacked card instead.
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {users.map((user) => (
            <Card
              key={user.id}
              elevation={0}
              onClick={() => navigate(`/admin/users/${user.id}`)}
              sx={{
                border: '1px solid #E5E7EB',
                borderRadius: 2,
                backgroundColor: '#FFFFFF',
                cursor: 'pointer',
                '&:hover': { borderColor: '#D1D5DB' },
              }}
            >
              <CardContent sx={{ p: 2.5 }}>
                <Typography sx={{ fontWeight: 700, color: '#111827', mb: 0.25 }}>
                  {user.name}
                </Typography>
                <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', overflowWrap: 'anywhere', mb: 1.5 }}>
                  {user.email}
                </Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.35,
                      borderRadius: '9999px',
                      backgroundColor: user.role === 'ADMIN' ? '#EDE9FE' : '#F3F4F6',
                      color: user.role === 'ADMIN' ? '#5B21B6' : '#374151',
                      fontSize: '0.785rem',
                      fontWeight: 600,
                    }}
                  >
                    {user.role === 'ADMIN' ? 'Admin' : 'Student'}
                  </Box>
                  <Box
                    sx={{
                      px: 1.5,
                      py: 0.35,
                      borderRadius: '9999px',
                      backgroundColor: user.emailVerified ? '#D1FAE5' : '#FEF3C7',
                      color: user.emailVerified ? '#065F46' : '#92400E',
                      fontSize: '0.785rem',
                      fontWeight: 600,
                    }}
                  >
                    {user.emailVerified ? 'Verified' : 'Not verified'}
                  </Box>
                  {user.suspended && (
                    <Box
                      sx={{
                        px: 1.5,
                        py: 0.35,
                        borderRadius: '9999px',
                        backgroundColor: '#FEE2E2',
                        color: '#991B1B',
                        fontSize: '0.785rem',
                        fontWeight: 600,
                      }}
                    >
                      Suspended
                    </Box>
                  )}
                  <Typography sx={{ color: '#6B7280', fontSize: '0.85rem', alignSelf: 'center' }}>
                    Joined {new Date(user.createdAt).toLocaleDateString()}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      ) : (
        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #E5E7EB', borderRadius: 2 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Role</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Verified</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Joined</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((user) => (
                <TableRow
                  key={user.id}
                  hover
                  onClick={() => navigate(`/admin/users/${user.id}`)}
                  sx={{ cursor: 'pointer' }}
                >
                  <TableCell>{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.role === 'ADMIN' ? 'Admin' : 'Student'}</TableCell>
                  <TableCell>{user.emailVerified ? 'Yes' : 'No'}</TableCell>
                  <TableCell sx={user.suspended ? { color: '#991B1B', fontWeight: 600 } : undefined}>
                    {user.suspended ? 'Suspended' : 'Active'}
                  </TableCell>
                  <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

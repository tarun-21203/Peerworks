import { Box, Typography } from '@mui/material';
import type { AdminDispute } from '../services/adminService';
import { nameOf } from '../utils/disputes';

/**
 * US-47 AC1: both people in a dispute with their emails, and each side's
 * account: the reason it was raised for and the other side's response.
 */
export default function DisputeAccounts({ dispute }: { dispute: AdminDispute }) {
  const otherRole = dispute.raisedByRole === 'POSTER' ? 'APPLICANT' : 'POSTER';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box>
        <Typography sx={{ color: '#374151', fontSize: '0.925rem' }}>
          {`Poster: ${dispute.poster.name} · ${dispute.poster.email}`}
        </Typography>
        <Typography sx={{ color: '#374151', fontSize: '0.925rem' }}>
          {`Applicant: ${dispute.applicant.name} · ${dispute.applicant.email}`}
        </Typography>
      </Box>
      <Account heading={`Raised by ${nameOf(dispute, dispute.raisedByRole)}`} text={dispute.reason} />
      {dispute.response ? (
        <Account
          heading={`Response from ${nameOf(dispute, dispute.respondedByRole ?? otherRole)}`}
          text={dispute.response}
        />
      ) : (
        <Typography sx={{ color: '#6B7280', fontStyle: 'italic' }}>
          {`${nameOf(dispute, otherRole)} has not added their account yet.`}
        </Typography>
      )}
    </Box>
  );
}

function Account({ heading, text }: { heading: string; text: string }) {
  return (
    <Box sx={{ borderLeft: '3px solid #E5E7EB', pl: 1.5 }}>
      <Typography sx={{ color: '#6B7280', fontSize: '0.875rem', fontWeight: 600 }}>{heading}</Typography>
      <Typography sx={{ color: '#111827', whiteSpace: 'pre-wrap' }}>{text}</Typography>
    </Box>
  );
}

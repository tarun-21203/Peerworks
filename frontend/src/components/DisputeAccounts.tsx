import { Box, Typography } from '@mui/material';
import type { AdminDispute } from '../services/adminService';

/** The name of the student on one side of the dispute. */
export function nameOf(dispute: AdminDispute, role: 'POSTER' | 'APPLICANT'): string {
  return role === 'POSTER' ? dispute.poster.name : dispute.applicant.name;
}

/** US-47 AC2: where the payment went, e.g. "Released to John Doe". */
export function outcomeLabel(dispute: AdminDispute): string {
  return dispute.outcome === 'RELEASE'
    ? `Released to ${dispute.applicant.name}`
    : `Refunded to ${dispute.poster.name}`;
}

/** The amount and what happened to it. */
export function amountLabel(dispute: AdminDispute): string {
  const amount = dispute.amount == null ? 'Payment' : `$${dispute.amount.toFixed(2)}`;
  return `${amount} ${dispute.paymentStatus.toLowerCase()}`;
}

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

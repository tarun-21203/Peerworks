import { Box, Typography } from '@mui/material';
import WorkIcon from '@mui/icons-material/WorkRounded';
import AccessTimeIcon from '@mui/icons-material/AccessTimeRounded';
import AttachMoneyIcon from '@mui/icons-material/AttachMoneyRounded';
import type { PostingSummary } from '../types';
import {
  formatCommitmentType,
  formatCompensation,
  formatRelativeTime,
  getDomainColor,
} from '../utils/formatters';

interface PostingCardProps {
  posting: PostingSummary;
  onClick: () => void;
}

export default function PostingCard({ posting, onClick }: PostingCardProps) {
  const domainStyle = getDomainColor(posting.domain);
  const timeAgo = formatRelativeTime(posting.createdAt);
  const commitment = formatCommitmentType(posting.commitmentType);

  return (
    <Box
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      sx={{
        backgroundColor: '#FFFFFF',
        borderRadius: '12px',
        border: '1px solid #E5E7EB',
        p: { xs: 2, sm: 2.5 },
        display: 'flex',
        alignItems: 'flex-start',
        gap: { xs: 1.5, sm: 2.25 },
        cursor: 'pointer',
        transition: 'all 0.15s ease-in-out',
        '&:hover': {
          borderColor: '#D1D5DB',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
        },
      }}
    >
      {/* Icon block */}
      <Box
        sx={{
          width: { xs: 40, sm: 48 },
          height: { xs: 40, sm: 48 },
          borderRadius: '10px',
          backgroundColor: domainStyle.bg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <WorkIcon sx={{ fontSize: { xs: 20, sm: 24 }, color: domainStyle.iconColor }} />
      </Box>

      {/* Main card info */}
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        {/* Top title and relative time */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: { xs: '1rem', sm: '1.05rem' },
              color: '#111827',
              letterSpacing: '-0.01em',
            }}
          >
            {posting.title}
          </Typography>
          <Typography
            sx={{
              fontSize: '0.825rem',
              color: '#6B7280',
              flexShrink: 0,
            }}
          >
            {timeAgo}
          </Typography>
        </Box>

        {/* Subtitle row */}
        <Typography
          sx={{
            fontSize: '0.885rem',
            color: '#6B7280',
            mt: 0.3,
            mb: 1.5,
          }}
        >
          {posting.domain}, posted by {posting.posterName}
        </Typography>

        {/* Details row */}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: { xs: 1.5, sm: 2.5 },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <AccessTimeIcon sx={{ fontSize: 16, color: '#6B7280' }} />
            <Typography sx={{ fontSize: '0.85rem', color: '#4B5563', fontWeight: 500 }}>
              {posting.timeCommitment}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
            <AttachMoneyIcon sx={{ fontSize: 17, color: '#6B7280' }} />
            <Typography sx={{ fontSize: '0.85rem', color: '#4B5563', fontWeight: 500 }}>
              {formatCompensation(posting.compensation, posting.commitmentType)}
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'inline-block',
              px: 1.5,
              py: 0.35,
              borderRadius: '9999px',
              border: '1px solid #E5E7EB',
              fontSize: '0.785rem',
              fontWeight: 600,
              color: '#374151',
              backgroundColor: '#FFFFFF',
            }}
          >
            {commitment}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

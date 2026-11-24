import type { CommitmentType } from '../types';

export function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);

  if (diffDays <= 0) {
    if (diffHour <= 0) {
      if (diffMin <= 1) return 'Just now';
      return `${diffMin}m ago`;
    }
    return `${diffHour}h ago`;
  }
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks === 1) return '1 week ago';
  if (diffWeeks < 4) return `${diffWeeks} weeks ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return '1 month ago';
  return `${diffMonths} months ago`;
}

export function formatCommitmentType(type: CommitmentType | string): string {
  switch (type) {
    case 'PART_TIME':
      return 'Part-time';
    case 'FLEXIBLE':
      return 'Flexible';
    case 'ONE_TIME':
      return 'One-time';
    default:
      return type || 'Part-time';
  }
}

// One-time postings are a flat fee; everything else is paid hourly.
// Cents are shown only when non-zero ($22.50, but $200).
export function formatCompensation(
  amount: number,
  type: CommitmentType | string,
  long = false,
): string {
  const n = Number(amount);
  const value = `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  if (type === 'ONE_TIME') {
    return long ? `${value} flat fee` : `${value} flat`;
  }
  return long ? `${value} per hour` : `${value}/hr`;
}

export interface DomainColorConfig {
  bg: string;
  iconColor: string;
  badgeBg: string;
  badgeText: string;
}

export function getDomainColor(domain: string): DomainColorConfig {
  const normalized = domain?.toLowerCase() || '';

  if (normalized.includes('soft') || normalized.includes('web') || normalized.includes('code')) {
    return {
      bg: '#E0EDFA',
      iconColor: '#2B6CB0',
      badgeBg: '#EBF4FE',
      badgeText: '#2B6CB0',
    };
  }
  if (normalized.includes('data') || normalized.includes('anal')) {
    return {
      bg: '#EFE6FA',
      iconColor: '#7C3AED',
      badgeBg: '#F5EEFC',
      badgeText: '#7C3AED',
    };
  }
  if (normalized.includes('design') || normalized.includes('ui') || normalized.includes('ux')) {
    return {
      bg: '#FAECE4',
      iconColor: '#C05621',
      badgeBg: '#FDF1EB',
      badgeText: '#C05621',
    };
  }
  if (normalized.includes('tutor') || normalized.includes('teach')) {
    return {
      bg: '#FAF1D8',
      iconColor: '#B7791F',
      badgeBg: '#FDF7E7',
      badgeText: '#B7791F',
    };
  }
  if (normalized.includes('research') || normalized.includes('sci')) {
    return {
      bg: '#E2F3E8',
      iconColor: '#2F855A',
      badgeBg: '#EAF7EE',
      badgeText: '#2F855A',
    };
  }

  return {
    bg: '#E5E7EB',
    iconColor: '#4B5563',
    badgeBg: '#F3F4F6',
    badgeText: '#4B5563',
  };
}

/** A calendar date from the API ("2026-12-20"), shown in the reader's locale without shifting the day. */
export function formatCalendarDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/** Today (or any moment) as the reader's local calendar day, "2026-11-16", for date inputs. */
export function localIsoDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

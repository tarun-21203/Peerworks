import type { AdminDispute } from '../services/adminService';

/** US-47: the name of the student on one side of the dispute. */
export function nameOf(dispute: AdminDispute, role: 'POSTER' | 'APPLICANT'): string {
  return role === 'POSTER' ? dispute.poster.name : dispute.applicant.name;
}

/** US-47 AC2: where the payment went, e.g. "Released to John Doe". */
export function outcomeLabel(dispute: AdminDispute): string {
  return dispute.outcome === 'RELEASE'
    ? `Released to ${dispute.applicant.name}`
    : `Refunded to ${dispute.poster.name}`;
}

/** US-47: the amount and what happened to it, e.g. "$20.00 held". */
export function amountLabel(dispute: AdminDispute): string {
  const amount = dispute.amount == null ? 'Payment' : `$${dispute.amount.toFixed(2)}`;
  return `${amount} ${dispute.paymentStatus.toLowerCase()}`;
}

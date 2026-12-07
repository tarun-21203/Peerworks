import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ApplyModal from './ApplyModal';
import { applicationService } from '../services/applicationService';
import { apiError } from '../test/apiErrors';
import { postingDetail } from '../test/fixtures';
import type { Application } from '../types';

vi.mock('../services/applicationService', () => ({
  applicationService: { applyToPosting: vi.fn() },
}));

const applyToPosting = vi.mocked(applicationService.applyToPosting);
const onClose = vi.fn();
const onSuccess = vi.fn();

function renderModal() {
  render(<ApplyModal open posting={postingDetail()} onClose={onClose} onSuccess={onSuccess} />);
}

function noteBox() {
  return screen.getByLabelText('Your note');
}

describe('ApplyModal', () => {
  beforeEach(() => vi.resetAllMocks());

  it('names the posting and its poster', () => {
    renderModal();

    expect(screen.getByText('Apply to Calculus tutor')).toBeInTheDocument();
    expect(screen.getByText(/write a short note for riya shah/i)).toBeInTheDocument();
  });

  // US-14 AC1: the application carries the student's trimmed note.
  it('submits the trimmed note', async () => {
    const application = { id: 7 } as Application;
    applyToPosting.mockResolvedValue(application);
    renderModal();

    await userEvent.type(noteBox(), '  I tutored calculus for two years  ');
    await userEvent.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(applyToPosting).toHaveBeenCalledWith(4, { shortNote: 'I tutored calculus for two years' });
    expect(onSuccess).toHaveBeenCalledWith(application);
  });

  it('asks for a note before submitting', async () => {
    renderModal();

    await userEvent.type(noteBox(), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please write a note before submitting.');
    expect(applyToPosting).not.toHaveBeenCalled();
  });

  // The note is capped at 500 characters as it is typed, and the counter shows the length.
  it('stops the note at 500 characters', () => {
    renderModal();

    fireEvent.change(noteBox(), { target: { value: 'a'.repeat(500) } });
    fireEvent.change(noteBox(), { target: { value: 'a'.repeat(501) } });

    expect(noteBox()).toHaveValue('a'.repeat(500));
    expect(screen.getByText('500/500')).toBeInTheDocument();
  });

  it.each([
    ['the API message', apiError(409, { message: 'You have already applied.' }), 'You have already applied.'],
    ['a fallback for any other failure', new Error('offline'), 'Failed to submit application. Please try again.'],
  ])('shows %s when applying fails', async (_label, error, message) => {
    applyToPosting.mockRejectedValue(error);
    renderModal();

    await userEvent.type(noteBox(), 'Keen to help');
    await userEvent.click(screen.getByRole('button', { name: 'Submit application' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('closes on Cancel', async () => {
    renderModal();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
  });
});

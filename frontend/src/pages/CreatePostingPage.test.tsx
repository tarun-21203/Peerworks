import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CreatePostingPage from './CreatePostingPage';
import { useAuth } from '../auth/AuthContext';
import { postingService } from '../services/postingService';
import { apiError } from '../test/apiErrors';
import { postingDetail, student } from '../test/fixtures';

vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }));

vi.mock('../services/postingService', () => ({
  postingService: { createPosting: vi.fn(), updatePosting: vi.fn(), getPostingById: vi.fn() },
}));

const postings = vi.mocked(postingService);

function Location() {
  return <span data-testid="location">{useLocation().pathname}</span>;
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/postings/new" element={<CreatePostingPage />} />
        <Route path="/my-postings/:id/edit" element={<CreatePostingPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );
}

// The long text fields are set in one change: typing them key by key re-renders the whole
// form per keystroke and took over 15 s on the shared CI runner. The hours and compensation
// are still typed, since their filters act on each keystroke.
async function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: 'Logo design' } });
  fireEvent.change(screen.getByLabelText(/^description/i), { target: { value: 'A logo for our society' } });
  fireEvent.change(screen.getByLabelText(/^skill needed/i), { target: { value: 'Illustrator' } });
  await userEvent.type(screen.getByLabelText(/^hours per week/i), '6');
  await userEvent.type(screen.getByLabelText(/^compensation per hour/i), '30');
}

describe('CreatePostingPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(useAuth).mockReturnValue({ user: student() } as unknown as ReturnType<typeof useAuth>);
  });

  // US-07 AC1: a published posting opens on its own page.
  it('publishes the posting and opens it', async () => {
    postings.createPosting.mockResolvedValue(postingDetail({ id: 12 }));
    renderAt('/postings/new');

    await fillRequiredFields();
    await userEvent.click(screen.getByRole('button', { name: 'Publish posting' }));

    expect(postings.createPosting).toHaveBeenCalledWith({
      title: 'Logo design',
      description: 'A logo for our society',
      skillNeeded: 'Illustrator',
      domain: 'Software',
      timeCommitment: '6 hours/week',
      commitmentType: 'PART_TIME',
      compensation: 30,
    });
    expect(await screen.findByTestId('location')).toHaveTextContent('/postings/12');
  });

  // A one-time job is paid as a flat fee, so the compensation label changes.
  it('asks for a flat fee for a one-time job', async () => {
    renderAt('/postings/new');

    await userEvent.click(screen.getByRole('combobox', { name: 'Commitment type' }));
    await userEvent.click(screen.getByRole('option', { name: 'One-time' }));

    expect(screen.getByLabelText(/total compensation \(flat fee\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^total hours/i)).toBeInTheDocument();
    expect(screen.getByText('One payment for the whole task')).toBeInTheDocument();
  });

  // US-07 AC2: the API owns the required-field rules; each message shows under its field.
  it('shows the field errors the API returns', async () => {
    postings.createPosting.mockRejectedValue(
      apiError(400, { fieldErrors: { title: 'Title is required', compensation: 'Compensation is required' } }),
    );
    renderAt('/postings/new');

    await fillRequiredFields();
    await userEvent.click(screen.getByRole('button', { name: 'Publish posting' }));

    expect(await screen.findByText('Please fill in the highlighted fields.')).toBeInTheDocument();
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Compensation is required')).toBeInTheDocument();
  });

  it('clears a field error once the field is typed in', async () => {
    renderAt('/postings/new');
    await userEvent.click(screen.getByRole('button', { name: 'Publish posting' }));
    await screen.findByText('Title is required');

    await userEvent.type(screen.getByLabelText(/^title/i), 'L');

    expect(screen.queryByText('Title is required')).not.toBeInTheDocument();
  });

  it.each([
    ['the API message', apiError(409, { message: 'Complete your profile first.' }), 'Complete your profile first.'],
    ['a fallback for any other failure', new Error('offline'), 'Could not publish the posting. Please try again.'],
  ])('shows %s when publishing fails', async (_label, error, message) => {
    postings.createPosting.mockRejectedValue(error);
    renderAt('/postings/new');

    await fillRequiredFields();
    await userEvent.click(screen.getByRole('button', { name: 'Publish posting' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  // US-04 AC3: an incomplete profile cannot publish.
  it('blocks publishing until the profile is complete', () => {
    vi.mocked(useAuth).mockReturnValue({
      user: student({ profileComplete: false }),
    } as unknown as ReturnType<typeof useAuth>);
    renderAt('/postings/new');

    expect(screen.getByText(/complete your profile to publish a posting/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish posting' })).toBeDisabled();
  });

  it('goes back to the feed on Cancel', async () => {
    renderAt('/postings/new');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByTestId('location')).toHaveTextContent('/postings');
  });

  // The form refuses input the server would reject, names each problem and sends nothing.
  describe('validation', () => {
    async function publish() {
      await userEvent.click(screen.getByRole('button', { name: 'Publish posting' }));
    }

    it('names every missing field and sends nothing', async () => {
      renderAt('/postings/new');

      await publish();

      expect(screen.getByText('Title is required')).toBeInTheDocument();
      expect(screen.getByText('Description is required')).toBeInTheDocument();
      expect(screen.getByText('Skill needed is required')).toBeInTheDocument();
      expect(screen.getByText('Time commitment is required')).toBeInTheDocument();
      expect(screen.getByText('Compensation is required')).toBeInTheDocument();
      expect(screen.getByText('Please fill in the highlighted fields.')).toBeInTheDocument();
      expect(postings.createPosting).not.toHaveBeenCalled();
    });

    // The screenshot bug: letters were accepted as a time commitment.
    it('takes only digits for the hours', async () => {
      renderAt('/postings/new');
      const hours = screen.getByLabelText(/^hours per week/i);

      await userEvent.type(hours, 'hiiq');
      expect(hours).toHaveValue('');
      await userEvent.type(hours, '1a2');
      expect(hours).toHaveValue('12');
    });

    it.each([
      ['0', 'Enter the hours as a number from 1 to 168'],
      ['169', 'Enter the hours as a number from 1 to 168'],
    ])('refuses %s hours', async (value, message) => {
      renderAt('/postings/new');
      await fillRequiredFields();
      const hours = screen.getByLabelText(/^hours per week/i);
      await userEvent.clear(hours);
      await userEvent.type(hours, value);

      await publish();

      expect(screen.getByText(message)).toBeInTheDocument();
      expect(postings.createPosting).not.toHaveBeenCalled();
    });

    it('sends the hours of a one-time job as a total', async () => {
      postings.createPosting.mockResolvedValue(postingDetail({ id: 12 }));
      renderAt('/postings/new');
      await fillRequiredFields();
      await userEvent.click(screen.getByRole('combobox', { name: 'Commitment type' }));
      await userEvent.click(screen.getByRole('option', { name: 'One-time' }));

      await publish();

      expect(postings.createPosting).toHaveBeenCalledWith(
        expect.objectContaining({ timeCommitment: '6 hours total', commitmentType: 'ONE_TIME' }),
      );
    });

    it('takes only dollars and cents for the compensation', async () => {
      renderAt('/postings/new');
      const pay = screen.getByLabelText(/^compensation per hour/i);

      await userEvent.type(pay, 'abc22.505');

      expect(pay).toHaveValue('22.50');
    });

    it('refuses a zero compensation', async () => {
      renderAt('/postings/new');
      await fillRequiredFields();
      const pay = screen.getByLabelText(/^compensation per hour/i);
      await userEvent.clear(pay);
      await userEvent.type(pay, '0');

      await publish();

      expect(screen.getByText('Compensation must be greater than 0')).toBeInTheDocument();
      expect(postings.createPosting).not.toHaveBeenCalled();
    });

    it('refuses a title longer than 255 characters', async () => {
      renderAt('/postings/new');
      await fillRequiredFields();
      fireEvent.change(screen.getByLabelText(/^title/i), { target: { value: 'x'.repeat(256) } });

      await publish();

      expect(screen.getByText('Title must be 255 characters or fewer')).toBeInTheDocument();
      expect(postings.createPosting).not.toHaveBeenCalled();
    });

    it('shows a field\'s problem as soon as the user leaves it', async () => {
      renderAt('/postings/new');

      await userEvent.click(screen.getByLabelText(/^title/i));
      await userEvent.tab();

      expect(screen.getByText('Title is required')).toBeInTheDocument();
    });
  });

  describe('editing (US-10)', () => {
    it('prefills the form and saves the changes', async () => {
      postings.getPostingById.mockResolvedValue(
        postingDetail({ id: 4, isOwner: true, skillNeeded: 'Calculus', timeCommitment: '3 hrs/week' }),
      );
      postings.updatePosting.mockResolvedValue(postingDetail({ id: 4 }));
      renderAt('/my-postings/4/edit');

      const title = await screen.findByLabelText(/^title/i);
      expect(title).toHaveValue('Calculus tutor');
      expect(screen.getByLabelText(/^hours per week/i)).toHaveValue('3');
      await userEvent.clear(title);
      await userEvent.type(title, 'Calculus and algebra tutor');
      await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

      expect(postings.updatePosting).toHaveBeenCalledWith(
        '4',
        expect.objectContaining({
          title: 'Calculus and algebra tutor',
          compensation: 25,
          domain: 'Tutoring',
          timeCommitment: '3 hours/week',
        }),
      );
      expect(await screen.findByTestId('location')).toHaveTextContent('/postings/4');
    });

    it.each([
      ['someone else\'s posting', postingDetail({ isOwner: false }), 'You can only edit your own postings.'],
      ['a closed posting', postingDetail({ isOwner: true, status: 'CLOSED' }), 'Only open postings can be edited.'],
    ])('refuses to edit %s', async (_label, posting, message) => {
      postings.getPostingById.mockResolvedValue(posting);
      renderAt('/my-postings/4/edit');

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    });

    it('says when the posting cannot be loaded', async () => {
      postings.getPostingById.mockRejectedValue(new Error('offline'));
      renderAt('/my-postings/4/edit');

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this posting. Please try again.');
    });

    it('uses the edit fallback message when saving fails', async () => {
      postings.getPostingById.mockResolvedValue(postingDetail({ isOwner: true, timeCommitment: '2 hours/week' }));
      postings.updatePosting.mockRejectedValue(new Error('offline'));
      renderAt('/my-postings/4/edit');

      await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your changes. Please try again.');
    });

    it('goes back to My postings on Cancel', async () => {
      postings.getPostingById.mockResolvedValue(postingDetail({ isOwner: true }));
      renderAt('/my-postings/4/edit');

      await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

      expect(screen.getByTestId('location')).toHaveTextContent('/my-postings');
    });
  });
});

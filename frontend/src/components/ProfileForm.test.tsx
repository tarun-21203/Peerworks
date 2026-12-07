import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileForm from './ProfileForm';
import { addCustomTag, type ProfileInput, type TagOptions } from '../lib/profileApi';
import { apiError } from '../test/apiErrors';

// Keep the real validation rules; only the network call is replaced.
vi.mock('../lib/profileApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/profileApi')>()),
  addCustomTag: vi.fn(),
}));

const tags: TagOptions = {
  interests: [
    { id: 1, name: 'Design' },
    { id: 2, name: 'Tutoring' },
  ],
  skills: [{ id: 10, name: 'Java' }],
};

const empty: ProfileInput = { name: '', department: '', bio: '', interestIds: [], skillIds: [] };
const onSubmit = vi.fn();
const onCancel = vi.fn();

function renderForm(initial: ProfileInput = empty) {
  render(
    <ProfileForm initial={initial} tags={tags} submitLabel="Save profile" onSubmit={onSubmit} onCancel={onCancel} />,
  );
}

function chip(name: string) {
  return screen.getByRole('button', { name });
}

// Set in one change each: typing key by key re-renders the whole form and is slow on the CI runner.
function fillAboutYou() {
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Sam Lee' } });
  fireEvent.change(screen.getByLabelText(/department/i), { target: { value: 'Computer Science' } });
}

describe('ProfileForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    onSubmit.mockResolvedValue(undefined);
  });

  // US-04 AC1: a complete profile is saved with the chosen interest and skill tags.
  it('saves the profile with the chosen tags', async () => {
    renderForm();

    fillAboutYou();
    fireEvent.change(screen.getByLabelText(/bio/i), { target: { value: 'Third-year CS' } });
    await userEvent.click(chip('Tutoring'));
    await userEvent.click(chip('Java'));
    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Sam Lee',
      department: 'Computer Science',
      bio: 'Third-year CS',
      interestIds: [2],
      skillIds: [10],
    });
  });

  // US-04 AC2: the missing fields are named and nothing is saved.
  it('names every missing required field', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(screen.getByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Department is required')).toBeInTheDocument();
    expect(screen.getByText('Choose at least one interest tag')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  // The profile columns hold 255 characters.
  it('refuses a name or department longer than 255 characters', async () => {
    renderForm({ ...empty, interestIds: [1] });
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'x'.repeat(256) } });
    fireEvent.change(screen.getByLabelText(/department/i), { target: { value: 'y'.repeat(256) } });

    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(screen.getByText('Name must be 255 characters or fewer')).toBeInTheDocument();
    expect(screen.getByText('Department must be 255 characters or fewer')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('toggles a tag off when it is chosen again', async () => {
    renderForm({ ...empty, interestIds: [1] });

    expect(chip('Design')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip('Design'));

    expect(chip('Design')).toHaveAttribute('aria-pressed', 'false');
  });

  it('counts the bio characters', async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText(/bio/i), 'Hello');

    expect(screen.getByText('5 / 500')).toBeInTheDocument();
  });

  it('shows the server error when saving fails', async () => {
    onSubmit.mockRejectedValue(apiError(400, { message: 'Department is too long' }));
    renderForm({ ...empty, name: 'Sam', department: 'CS', interestIds: [1] });

    await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Department is too long');
  });

  it('cancels', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalled();
  });

  // US-06 AC1: a student adds their own tag; it joins the list already selected.
  describe('custom tags', () => {
    function openCustomInput(kind: 'Interests' | 'Skills') {
      return userEvent.click(screen.getByRole('button', { name: `Add a custom tag to ${kind}` }));
    }

    it('adds a custom interest and selects it', async () => {
      vi.mocked(addCustomTag).mockResolvedValue({ id: 3, name: 'Robotics' });
      renderForm();

      await openCustomInput('Interests');
      await userEvent.type(screen.getByPlaceholderText('Add your own interests'), 'Robotics');
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));

      expect(addCustomTag).toHaveBeenCalledWith('interests', 'Robotics');
      expect(await screen.findByRole('button', { name: 'Robotics' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByPlaceholderText('Add your own interests')).not.toBeInTheDocument();
    });

    it('selects an existing tag instead of listing it twice', async () => {
      vi.mocked(addCustomTag).mockResolvedValue({ id: 10, name: 'Java' });
      renderForm();

      await openCustomInput('Skills');
      await userEvent.type(screen.getByPlaceholderText('Add your own skills'), 'java{Enter}');

      expect(await screen.findByRole('button', { name: 'Java' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getAllByRole('button', { name: 'Java' })).toHaveLength(1);
    });

    it('keeps an already selected tag selected once', async () => {
      vi.mocked(addCustomTag).mockResolvedValue({ id: 1, name: 'Design' });
      renderForm({ ...empty, name: 'Sam', department: 'CS', interestIds: [1] });

      await openCustomInput('Interests');
      await userEvent.type(screen.getByPlaceholderText('Add your own interests'), 'Design{Enter}');
      await screen.findByRole('button', { name: 'Add a custom tag to Interests' });
      await userEvent.click(screen.getByRole('button', { name: 'Save profile' }));

      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ interestIds: [1] }));
    });

    it('checks the name before sending it', async () => {
      renderForm();

      await openCustomInput('Interests');
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));

      expect(screen.getByText('Enter a tag name')).toBeInTheDocument();
      expect(addCustomTag).not.toHaveBeenCalled();
    });

    it('shows why the server refused the tag', async () => {
      vi.mocked(addCustomTag).mockRejectedValue(apiError(400, { message: 'Tag name is not allowed' }));
      renderForm();

      await openCustomInput('Interests');
      await userEvent.type(screen.getByPlaceholderText('Add your own interests'), 'Robotics');
      await userEvent.click(screen.getByRole('button', { name: 'Add' }));

      expect(await screen.findByText('Tag name is not allowed')).toBeInTheDocument();
    });

    it.each([
      ['the Cancel button', async () => {
        const row = screen.getByPlaceholderText('Add your own interests').closest('div.MuiBox-root') as HTMLElement;
        await userEvent.click(within(row).getByRole('button', { name: 'Cancel' }));
      }],
      ['the Escape key', () => userEvent.keyboard('{Escape}')],
    ])('closes the custom input with %s', async (_label, close) => {
      renderForm();
      await openCustomInput('Interests');

      await close();

      expect(screen.queryByPlaceholderText('Add your own interests')).not.toBeInTheDocument();
      expect(onCancel).not.toHaveBeenCalled();
    });
  });
});

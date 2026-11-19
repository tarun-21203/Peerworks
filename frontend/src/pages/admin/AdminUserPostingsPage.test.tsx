import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminUserPostingsPage from './AdminUserPostingsPage';
import { adminService, type AdminUser } from '../../services/adminService';

vi.mock('../../services/adminService', () => ({
  adminService: {
    getUsers: vi.fn(),
    getUserPostings: vi.fn(),
    suspendUser: vi.fn(),
    reinstateUser: vi.fn(),
  },
}));

const service = vi.mocked(adminService);

function student(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: 2,
    name: 'Sam Student',
    email: 'sam@dal.ca',
    role: 'STUDENT',
    emailVerified: true,
    createdAt: new Date().toISOString(),
    suspended: false,
    ...overrides,
  };
}

function suspendedStudent(): AdminUser {
  return student({
    suspended: true,
    suspendedAt: new Date().toISOString(),
    suspensionReason: 'Spam postings',
  });
}

function renderPage(userId = 2) {
  render(
    <MemoryRouter initialEntries={[`/admin/users/${userId}`]}>
      <Routes>
        <Route path="/admin/users/:userId" element={<AdminUserPostingsPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('AdminUserPostingsPage suspension', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    service.getUserPostings.mockResolvedValue([]);
  });

  // US-46 AC1: viewing a user, the administrator suspends them with a reason.
  it('suspends a student with a reason', async () => {
    service.getUsers.mockResolvedValue([student()]);
    service.suspendUser.mockResolvedValue(suspendedStudent());
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Suspend user' }));
    await userEvent.type(screen.getByLabelText(/reason/i), 'Spam postings');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend' }));

    expect(service.suspendUser).toHaveBeenCalledWith(2, 'Spam postings');
    // The page stays hidden from assistive tech until the dialog has closed.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('Suspended')).toBeInTheDocument();
    expect(screen.getByText('Reason: Spam postings')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reinstate user' })).toBeInTheDocument();
  });

  // US-46 AC3: a suspended user can be reinstated.
  it('reinstates a suspended student', async () => {
    service.getUsers.mockResolvedValue([suspendedStudent()]);
    service.reinstateUser.mockResolvedValue(student());
    renderPage();

    expect(await screen.findByText('Suspended')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reinstate user' }));

    expect(service.reinstateUser).toHaveBeenCalledWith(2);
    expect(await screen.findByRole('button', { name: 'Suspend user' })).toBeInTheDocument();
    expect(screen.queryByText('Suspended')).not.toBeInTheDocument();
  });

  // Administrators cannot be suspended, so no button is offered for them.
  it('offers no suspension for an administrator', async () => {
    service.getUsers.mockResolvedValue([student({ role: 'ADMIN', name: 'Tarun Admin' })]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Tarun Admin' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Suspend user' })).not.toBeInTheDocument();
  });

  it('shows an error when reinstating fails', async () => {
    service.getUsers.mockResolvedValue([suspendedStudent()]);
    service.reinstateUser.mockRejectedValue(new Error('network'));
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Reinstate user' }));

    expect(await screen.findByText('Could not reinstate this user. Please try again.')).toBeInTheDocument();
  });
});

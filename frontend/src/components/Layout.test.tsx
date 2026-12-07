import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Layout from './Layout';
import { notificationService } from '../services/notificationService';
import { useSmallScreen } from '../test/media';

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Sam Lee', role: 'STUDENT' }, logout: vi.fn() }),
}));

vi.mock('../services/notificationService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/notificationService')>()),
  notificationService: { getUnreadCount: vi.fn() },
}));

function renderLayout() {
  render(
    <MemoryRouter>
      <Layout>
        <h1>Page content</h1>
      </Layout>
    </MemoryRouter>,
  );
}

describe('Layout', () => {
  beforeEach(() => {
    vi.mocked(notificationService.getUnreadCount).mockResolvedValue(0);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('shows the page beside the sidebar on a wide screen', () => {
    renderLayout();

    expect(screen.getByRole('main')).toHaveTextContent('Page content');
    expect(screen.queryByRole('button', { name: 'Open navigation menu' })).not.toBeInTheDocument();
  });

  // On a phone the sidebar becomes a drawer so the page gets the full width.
  it('opens and closes the navigation drawer on a small screen', async () => {
    useSmallScreen();
    renderLayout();

    await userEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const drawer = screen.getByRole('presentation');
    expect(drawer).toBeVisible();

    await userEvent.keyboard('{Escape}');

    await waitFor(() => expect(drawer).not.toBeVisible());
    expect(screen.getByRole('main')).toHaveTextContent('Page content');
  });
});

import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, renderWithRouter } from '../helpers/renderApp';

describe('Authentication UI (Part B)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('1. register logs the user in and shows the events page', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/register')) {
        return jsonResponse(
          {
            token: 'jwt-new-user',
            user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
          },
          201,
        );
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    renderWithRouter(['/register'], fetchMock);

    await user.type(screen.getByLabelText('Name'), 'Alice');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
    expect(window.localStorage.getItem('etb_auth_session')).toContain('jwt-new-user');
  });

  it('2. login logs the user in and shows the events page', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({
          token: 'jwt-logged-in',
          user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
        });
      }
      if (url.endsWith('/events')) {
        return jsonResponse({ events: [] });
      }
      return jsonResponse({}, 404);
    }) as unknown as typeof fetch;

    renderWithRouter(['/login'], fetchMock);

    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();
  });

  it('3. server errors appear in the form and typed values are kept', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        { error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } },
        401,
      ),
    ) as unknown as typeof fetch;

    renderWithRouter(['/login'], fetchMock);

    const emailInput = screen.getByLabelText('Email') as HTMLInputElement;
    const passwordInput = screen.getByLabelText('Password') as HTMLInputElement;

    await user.type(emailInput, 'alice@example.com');
    await user.type(passwordInput, 'WrongPass123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(emailInput.value).toBe('alice@example.com');
    expect(passwordInput.value).toBe('WrongPass123');
  });

  it('4. a signed-out visit to a protected page redirects to login', async () => {
    renderWithRouter(['/events']);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('5. a 401 response signs the user out and redirects to login', async () => {
    window.localStorage.setItem(
      'etb_auth_session',
      JSON.stringify({
        token: 'expired-jwt',
        user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
      }),
    );

    const fetchMock = vi.fn(async () =>
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Token expired' } }, 401),
    ) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    await waitFor(() => {
      expect(window.localStorage.getItem('etb_auth_session')).toBeNull();
    });
  });

  it('6. logout clears the session and returns to login', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(
      'etb_auth_session',
      JSON.stringify({
        token: 'valid-jwt',
        user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
      }),
    );

    const fetchMock = vi.fn(async () => jsonResponse({ events: [] })) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByRole('heading', { name: 'Upcoming Events' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(window.localStorage.getItem('etb_auth_session')).toBeNull();
  });
});

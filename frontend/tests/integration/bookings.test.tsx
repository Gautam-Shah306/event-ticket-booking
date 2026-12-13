import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BookingDto } from '../../src/types/api';
import { jsonResponse, renderWithRouter } from '../helpers/renderApp';

function seedLoggedInUser() {
  window.localStorage.setItem(
    'etb_auth_session',
    JSON.stringify({
      token: 'valid-jwt',
      user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
    }),
  );
}

const confirmedUpcoming: BookingDto = {
  id: 'b-1',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPricePaise: 300000,
  status: 'CONFIRMED',
  bookedAt: '2027-02-01T10:00:00.000Z',
  cancelledAt: null,
  event: {
    id: 'evt-1',
    eventCode: 'CONF-2028',
    name: 'TypeScript Summit',
    venue: 'Bengaluru Hall',
    category: 'conference',
    startsAt: '2028-05-15T10:00:00.000Z',
    pricePaise: 150000,
  },
};

const alreadyCancelled: BookingDto = {
  ...confirmedUpcoming,
  id: 'b-2',
  tickets: 1,
  totalPricePaise: 50000,
  status: 'CANCELLED',
  bookedAt: '2027-01-15T10:00:00.000Z',
  cancelledAt: '2027-01-20T10:00:00.000Z',
  event: {
    id: 'evt-2',
    eventCode: 'JAZZ-2028',
    name: 'Jazz Evening',
    venue: 'Blue Club',
    category: 'concert',
    startsAt: '2028-06-20T18:00:00.000Z',
    pricePaise: 50000,
  },
};

const confirmedStarted: BookingDto = {
  ...confirmedUpcoming,
  id: 'b-3',
  tickets: 3,
  totalPricePaise: 75000,
  status: 'CONFIRMED',
  bookedAt: '2020-01-01T10:00:00.000Z',
  cancelledAt: null,
  event: {
    id: 'evt-3',
    eventCode: 'PAST-2020',
    name: 'Past Expo',
    venue: 'Old Grounds',
    category: 'expo',
    startsAt: '2020-02-01T10:00:00.000Z',
    pricePaise: 25000,
  },
};

describe('My Bookings UI (Part E)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    seedLoggedInUser();
  });

  it('1. lists event, tickets, total in rupees, booked date, and status', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ bookings: [confirmedUpcoming] }),
    ) as unknown as typeof fetch;

    renderWithRouter(['/bookings'], fetchMock);

    expect(await screen.findByText('TypeScript Summit')).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/)).toBeInTheDocument();
    expect(screen.getByText(/₹3,000\.00/)).toBeInTheDocument();
    expect(screen.getByText(/2027/)).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
  });

  it('2. Cancel shows only for confirmed bookings of events not yet started', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ bookings: [confirmedUpcoming, alreadyCancelled, confirmedStarted] }),
    ) as unknown as typeof fetch;

    renderWithRouter(['/bookings'], fetchMock);
    expect(await screen.findByText('TypeScript Summit')).toBeInTheDocument();

    const upcomingCard = screen.getByTestId('booking-card-b-1');
    expect(within(upcomingCard).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();

    const cancelledCard = screen.getByTestId('booking-card-b-2');
    expect(
      within(cancelledCard).queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument();

    const startedCard = screen.getByTestId('booking-card-b-3');
    expect(
      within(startedCard).queryByRole('button', { name: 'Cancel booking' }),
    ).not.toBeInTheDocument();
  });

  it('3. cancel asks for confirmation, then updates the status', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/bookings/b-1/cancel') && init?.method === 'POST') {
        return jsonResponse({
          booking: {
            ...confirmedUpcoming,
            status: 'CANCELLED',
            cancelledAt: '2027-02-02T10:00:00.000Z',
          },
        });
      }
      return jsonResponse({ bookings: [confirmedUpcoming] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/bookings'], fetchMock);
    const card = await screen.findByTestId('booking-card-b-1');
    await user.click(within(card).getByRole('button', { name: 'Cancel booking' }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/TypeScript Summit/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Confirm cancellation' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(within(screen.getByTestId('booking-card-b-1')).getByText('Cancelled')).toBeInTheDocument();
    expect(
      within(screen.getByTestId('booking-card-b-1')).queryByRole('button', {
        name: 'Cancel booking',
      }),
    ).not.toBeInTheDocument();
  });

  it('4. a failed cancel shows the server message', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/bookings/b-1/cancel') && init?.method === 'POST') {
        return jsonResponse(
          { error: { code: 'CONFLICT', message: 'Cannot cancel booking after event has started' } },
          409,
        );
      }
      return jsonResponse({ bookings: [confirmedUpcoming] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/bookings'], fetchMock);
    const card = await screen.findByTestId('booking-card-b-1');
    await user.click(within(card).getByRole('button', { name: 'Cancel booking' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm cancellation' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Cannot cancel booking after event has started',
    );
  });

  it('5. renders loading, empty, and error with retry states', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    let resolveFirst!: (res: Response) => void;

    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          attempt += 1;
          if (attempt === 1) {
            resolveFirst = resolve;
          } else {
            resolve(jsonResponse({ bookings: [] }));
          }
        }),
    ) as unknown as typeof fetch;

    renderWithRouter(['/bookings'], fetchMock);
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i);

    resolveFirst(
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Failed to load bookings' } }, 500),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load bookings');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
  });
});

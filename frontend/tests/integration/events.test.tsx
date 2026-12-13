import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventDto } from '../../src/types/api';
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

const futureEvent: EventDto = {
  id: 'evt-1',
  eventCode: 'CONF-2027',
  name: 'TypeScript Summit',
  venue: 'Bengaluru Hall',
  category: 'conference',
  startsAt: '2028-03-15T10:00:00.000Z',
  pricePaise: 150000,
  seatsAvailable: 12,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
};

const soldOutEvent: EventDto = {
  ...futureEvent,
  id: 'evt-2',
  eventCode: 'JAZZ-2027',
  name: 'Midnight Jazz',
  venue: 'Blue Club',
  category: 'concert',
  startsAt: '2028-04-20T18:00:00.000Z',
  pricePaise: 50000,
  seatsAvailable: 0,
};

const startedEvent: EventDto = {
  ...futureEvent,
  id: 'evt-3',
  eventCode: 'OLD-2020',
  name: 'Started Expo',
  venue: 'Old Grounds',
  category: 'expo',
  startsAt: '2020-01-01T10:00:00.000Z',
  pricePaise: 25000,
  seatsAvailable: 5,
};

describe('Events & Search (Part C)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    seedLoggedInUser();
  });

  it('1. upcoming events show name, category, venue, date, price in rupees, and seats', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ events: [futureEvent] })) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);

    expect(await screen.findByText('TypeScript Summit')).toBeInTheDocument();
    expect(screen.getByText('conference')).toBeInTheDocument();
    expect(screen.getByText(/Bengaluru Hall/)).toBeInTheDocument();
    expect(screen.getByText(/2028/)).toBeInTheDocument();
    expect(screen.getByText(/₹1,500\.00/)).toBeInTheDocument();
    expect(screen.getByText(/12 seats left/)).toBeInTheDocument();
  });

  it('2. filtering by name, venue, category, date range, and price range calls /search with right params', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/events/search')) {
        return jsonResponse({ events: [futureEvent] });
      }
      return jsonResponse({ events: [futureEvent, soldOutEvent] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByText('TypeScript Summit')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'TypeScript');
    await user.type(screen.getByLabelText('Venue'), 'Bengaluru');
    await user.type(screen.getByLabelText('Category'), 'conference');
    await user.type(screen.getByLabelText('From date'), '2028-03-01');
    await user.type(screen.getByLabelText('To date'), '2028-03-31');
    await user.type(screen.getByLabelText('Min price (₹)'), '1000');
    await user.type(screen.getByLabelText('Max price (₹)'), '2000');

    await user.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      const searchCall = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls
        .map((c) => String(c[0]))
        .find((u) => u.includes('/events/search'));
      expect(searchCall).toBeDefined();
      const qs = new URL(searchCall!).searchParams;
      expect(qs.get('name')).toBe('TypeScript');
      expect(qs.get('venue')).toBe('Bengaluru');
      expect(qs.get('category')).toBe('conference');
      expect(qs.get('from')).toMatch(/Z$/);
      expect(qs.get('to')).toMatch(/Z$/);
      expect(qs.get('minPrice')).toBe('100000');
      expect(qs.get('maxPrice')).toBe('200000');
    });
  });

  it('3. clear filters restores the full list', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/events/search')) {
        return jsonResponse({ events: [futureEvent] });
      }
      return jsonResponse({ events: [futureEvent, soldOutEvent] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByText('Midnight Jazz')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'TypeScript');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.queryByText('Midnight Jazz')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Midnight Jazz')).toBeInTheDocument();
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
  });

  it('4. renders loading, empty, and error with retry states', async () => {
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
            resolve(jsonResponse({ events: [] }));
          }
        }),
    ) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i);

    resolveFirst(
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Failed to load events' } }, 500),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load events');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/No upcoming events found/i)).toBeInTheDocument();
  });

  it('5. an invalid range shows the server message', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/events/search')) {
        return jsonResponse(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: [{ path: 'minPrice', message: 'minPrice must not exceed maxPrice' }],
            },
          },
          400,
        );
      }
      return jsonResponse({ events: [futureEvent] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByText('TypeScript Summit')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Min price (₹)'), '5000');
    await user.type(screen.getByLabelText('Max price (₹)'), '1000');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'minPrice must not exceed maxPrice',
    );
  });
});

describe('Booking flow (Part D)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    seedLoggedInUser();
  });

  it('1. Book is disabled when sold out, with a visible reason', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ events: [soldOutEvent] })) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByText('Midnight Jazz')).toBeInTheDocument();

    const card = screen.getByTestId('event-card-evt-2');
    expect(within(card).getByText('Sold out')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Book/i })).toBeDisabled();
  });

  it('2. Book is disabled once the event has started, with a visible reason', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ events: [startedEvent] })) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    expect(await screen.findByText('Started Expo')).toBeInTheDocument();

    const card = screen.getByTestId('event-card-evt-3');
    expect(within(card).getByText('Event started')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /Book/i })).toBeDisabled();
  });

  it('3. ticket picker allows 1 to seats available and shows the live total', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () => jsonResponse({ events: [futureEvent] })) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    await user.click(await screen.findByRole('button', { name: 'Book' }));

    const dialog = screen.getByRole('dialog');
    const picker = within(dialog).getByLabelText('Tickets') as HTMLInputElement;
    expect(picker).toHaveAttribute('min', '1');
    expect(picker).toHaveAttribute('max', '12');
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('₹1,500.00');

    await user.clear(picker);
    await user.type(picker, '3');
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('₹4,500.00');
  });

  it('4. successful booking confirms and updates the seat count', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/events/evt-1/book') && init?.method === 'POST') {
        return jsonResponse(
          {
            booking: {
              id: 'b-1',
              userId: 'u1',
              eventId: 'evt-1',
              tickets: 2,
              totalPricePaise: 300000,
              status: 'CONFIRMED',
              bookedAt: '2027-01-01T00:00:00.000Z',
              cancelledAt: null,
              event: futureEvent,
            },
          },
          201,
        );
      }
      return jsonResponse({ events: [futureEvent] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    await user.click(await screen.findByRole('button', { name: 'Book' }));

    const dialog = screen.getByRole('dialog');
    const picker = within(dialog).getByLabelText('Tickets');
    await user.clear(picker);
    await user.type(picker, '2');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/Booked 2 tickets/i);
    expect(screen.getByText(/10 seats left/)).toBeInTheDocument();
  });

  it('5. a 409 conflict shows the message and refreshes the event list', async () => {
    const user = userEvent.setup();
    let listCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/events/evt-1/book')) {
        return jsonResponse(
          { error: { code: 'CONFLICT', message: 'Insufficient seats available' } },
          409,
        );
      }
      listCalls += 1;
      if (listCalls === 1) {
        return jsonResponse({ events: [futureEvent] });
      }
      return jsonResponse({ events: [{ ...futureEvent, seatsAvailable: 1 }] });
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    await user.click(await screen.findByRole('button', { name: 'Book' }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm booking' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Insufficient seats available',
    );
    await waitFor(() => {
      expect(screen.getByText(/1 seats left|1 seat left/)).toBeInTheDocument();
    });
  });

  it('6. double clicks on confirm send only one booking request', async () => {
    const user = userEvent.setup();
    let bookRequests = 0;
    let resolveBook!: (res: Response) => void;

    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/events/evt-1/book')) {
        bookRequests += 1;
        return new Promise<Response>((resolve) => {
          resolveBook = resolve;
        });
      }
      return Promise.resolve(jsonResponse({ events: [futureEvent] }));
    }) as unknown as typeof fetch;

    renderWithRouter(['/events'], fetchMock);
    await user.click(await screen.findByRole('button', { name: 'Book' }));

    const confirmBtn = within(screen.getByRole('dialog')).getByRole('button', {
      name: 'Confirm booking',
    });
    await user.dblClick(confirmBtn);
    expect(bookRequests).toBe(1);

    resolveBook(
      jsonResponse(
        {
          booking: {
            id: 'b-1',
            userId: 'u1',
            eventId: 'evt-1',
            tickets: 1,
            totalPricePaise: 150000,
            status: 'CONFIRMED',
            bookedAt: '2027-01-01T00:00:00.000Z',
            cancelledAt: null,
            event: futureEvent,
          },
        },
        201,
      ),
    );
    expect(await screen.findByRole('status')).toBeInTheDocument();
  });
});

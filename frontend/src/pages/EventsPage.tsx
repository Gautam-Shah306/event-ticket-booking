import { useCallback, useEffect, useState } from 'react';
import { BookDialog } from '../components/events/BookDialog';
import { EventCard } from '../components/events/EventCard';
import { EventFilters } from '../components/events/EventFilters';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/Feedback';
import { useAuth } from '../context/useAuth';
import type { BookingDto, EventDto, SearchEventsParams } from '../types/api';
import { formatRupeesFromPaise } from '../utils/format';

export function EventsPage() {
  const { api } = useAuth();
  const [events, setEvents] = useState<EventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSearch, setActiveSearch] = useState<SearchEventsParams | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventDto | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadEvents = useCallback(
    async (searchParams: SearchEventsParams | null) => {
      setLoading(true);
      setError(null);
      try {
        const list = searchParams
          ? await api.searchEvents(searchParams)
          : await api.listEvents();
        setEvents(list);
        setNowMs(Date.now());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load events');
      } finally {
        setLoading(false);
      }
    },
    [api],
  );

  useEffect(() => {
    let active = true;
    api
      .listEvents()
      .then((list) => {
        if (!active) return;
        setEvents(list);
        setNowMs(Date.now());
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load events');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api]);

  function handleSearch(params: SearchEventsParams) {
    setActiveSearch(params);
    setConfirmation(null);
    void loadEvents(params);
  }

  function handleClear() {
    setActiveSearch(null);
    setConfirmation(null);
    void loadEvents(null);
  }

  function handleBooked(booking: BookingDto, bookedEvent: EventDto) {
    setSelectedEvent(null);
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === bookedEvent.id
          ? { ...ev, seatsAvailable: Math.max(0, ev.seatsAvailable - booking.tickets) }
          : ev,
      ),
    );
    const ticketLabel = booking.tickets === 1 ? 'ticket' : 'tickets';
    setConfirmation(
      `Booked ${booking.tickets} ${ticketLabel} for ${bookedEvent.name} (${formatRupeesFromPaise(booking.totalPricePaise)}).`,
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Upcoming Events</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Browse upcoming events, filter by details or budget, and reserve seats.
        </p>
      </div>

      <EventFilters loading={loading} onSearch={handleSearch} onClear={handleClear} />

      {confirmation ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-status-success-text/30 bg-status-success-bg px-4 py-3 text-sm font-medium text-status-success-text"
        >
          {confirmation}
        </div>
      ) : null}

      {error ? (
        <ErrorBanner message={error} onRetry={() => void loadEvents(activeSearch)} />
      ) : null}

      {loading ? (
        <LoadingState label="Loading upcoming events..." />
      ) : events.length === 0 && !error ? (
        <EmptyState
          title="No upcoming events found"
          description={
            activeSearch
              ? 'Try adjusting or clearing your search filters.'
              : 'Check back later for new scheduled events.'
          }
        />
      ) : (
        <div className="space-y-3">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              nowMs={nowMs}
              onBook={(target) => {
                setConfirmation(null);
                setSelectedEvent(target);
              }}
            />
          ))}
        </div>
      )}

      {selectedEvent ? (
        <BookDialog
          key={selectedEvent.id}
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onBooked={handleBooked}
          onConflict={() => loadEvents(activeSearch)}
        />
      ) : null}
    </section>
  );
}

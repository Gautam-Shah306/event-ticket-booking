import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookingCard } from '../components/bookings/BookingCard';
import { ConfirmCancelDialog } from '../components/bookings/ConfirmCancelDialog';
import { EmptyState, ErrorBanner, LoadingState } from '../components/ui/Feedback';
import { useAuth } from '../context/useAuth';
import type { BookingDto } from '../types/api';

export function BookingsPage() {
  const { api } = useAuth();
  const [bookings, setBookings] = useState<BookingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingDto | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getMyBookings();
      setBookings(list);
      setNowMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bookings');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    let active = true;
    api
      .getMyBookings()
      .then((list) => {
        if (!active) return;
        setBookings(list);
        setNowMs(Date.now());
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load bookings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api]);

  function handleCancelled(updated: BookingDto) {
    setSelectedBooking(null);
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">My Bookings</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Review your reservations and cancel eligible bookings before an event starts.
        </p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadBookings()} /> : null}

      {loading ? (
        <LoadingState label="Loading your bookings..." />
      ) : bookings.length === 0 && !error ? (
        <EmptyState
          title="No bookings yet"
          description="Browse upcoming events to reserve your first ticket."
          action={
            <Link
              to="/events"
              className="inline-flex min-h-10 items-center rounded-sm bg-accent-primary px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Browse events
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <BookingCard
              key={b.id}
              booking={b}
              nowMs={nowMs}
              onRequestCancel={setSelectedBooking}
            />
          ))}
        </div>
      )}

      {selectedBooking ? (
        <ConfirmCancelDialog
          key={selectedBooking.id}
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onCancelled={handleCancelled}
        />
      ) : null}
    </section>
  );
}

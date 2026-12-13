import { useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { useAuth } from '../../context/useAuth';
import type { BookingDto, EventDto } from '../../types/api';
import { formatLocalDateTime, formatRupeesFromPaise } from '../../utils/format';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { ErrorBanner } from '../ui/Feedback';
import { Input } from '../ui/Input';

export interface BookDialogProps {
  event: EventDto;
  onClose: () => void;
  onBooked: (booking: BookingDto, event: EventDto) => void;
  onConflict: () => Promise<void>;
}

export function BookDialog({ event, onClose, onBooked, onConflict }: BookDialogProps) {
  const { api } = useAuth();
  const [ticketsText, setTicketsText] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const parsedTickets = Number(ticketsText);
  const isValidTickets =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.seatsAvailable;

  const totalPaise = isValidTickets ? event.pricePaise * parsedTickets : 0;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlightRef.current || submitting) {
      return;
    }

    if (!isValidTickets) {
      setError(`Enter a whole number between 1 and ${event.seatsAvailable}`);
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const booking = await api.bookTickets(event.id, parsedTickets);
      onBooked(booking, event);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError(err.message);
        await onConflict();
      } else {
        setError(err instanceof Error ? err.message : 'Could not complete booking');
      }
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog open title={`Book tickets — ${event.name}`} onClose={onClose} busy={submitting}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1 text-sm text-text-secondary">
          <p>
            {event.venue} · {formatLocalDateTime(event.startsAt)}
          </p>
          <p className="tabular-nums">
            Price per ticket: {formatRupeesFromPaise(event.pricePaise)} ·{' '}
            {event.seatsAvailable} seats available
          </p>
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <Input
          label="Tickets"
          type="number"
          min={1}
          max={event.seatsAvailable}
          step={1}
          required
          value={ticketsText}
          onChange={(e) => setTicketsText(e.target.value)}
        />

        <div className="flex items-center justify-between rounded-sm border border-border-subtle bg-surface-secondary px-3 py-2 text-sm">
          <span className="text-text-secondary">Total</span>
          <span
            data-testid="booking-total"
            className="font-semibold tabular-nums text-text-primary"
          >
            {formatRupeesFromPaise(totalPaise)}
          </span>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {submitting ? 'Booking...' : 'Confirm booking'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

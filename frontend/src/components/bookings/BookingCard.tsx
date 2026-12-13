import type { BookingDto } from '../../types/api';
import { formatLocalDateTime, formatRupeesFromPaise } from '../../utils/format';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/Feedback';

export interface BookingCardProps {
  booking: BookingDto;
  nowMs: number;
  onRequestCancel: (booking: BookingDto) => void;
}

export function BookingCard({ booking, nowMs, onRequestCancel }: BookingCardProps) {
  const isConfirmed = booking.status === 'CONFIRMED';
  const hasStarted = Date.parse(booking.event.startsAt) <= nowMs;
  const canCancel = isConfirmed && !hasStarted;
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;

  return (
    <article
      data-testid={`booking-card-${booking.id}`}
      className="flex flex-col justify-between gap-4 rounded-md border border-border-subtle bg-surface-elevated p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-text-primary">{booking.event.name}</h2>
          <StatusBadge tone={isConfirmed ? 'success' : 'neutral'}>
            {isConfirmed ? 'Confirmed' : 'Cancelled'}
          </StatusBadge>
          <span className="font-mono text-xs text-text-muted">{booking.event.eventCode}</span>
        </div>

        <p className="text-sm text-text-secondary">
          {booking.event.venue} ·{' '}
          <span className="tabular-nums">{formatLocalDateTime(booking.event.startsAt)}</span>
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="tabular-nums text-text-primary">{ticketLabel}</span>
          <span className="font-semibold tabular-nums text-text-primary">
            Total: {formatRupeesFromPaise(booking.totalPricePaise)}
          </span>
          <span className="tabular-nums text-text-muted">
            Booked {formatLocalDateTime(booking.bookedAt)}
          </span>
        </div>
      </div>

      {canCancel ? (
        <div className="shrink-0">
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => onRequestCancel(booking)}
          >
            Cancel booking
          </Button>
        </div>
      ) : null}
    </article>
  );
}

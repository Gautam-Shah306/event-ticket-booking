import type { EventDto } from '../../types/api';
import { formatLocalDateTime, formatRupeesFromPaise } from '../../utils/format';
import { Button } from '../ui/Button';
import { StatusBadge } from '../ui/Feedback';

export interface EventCardProps {
  event: EventDto;
  nowMs: number;
  onBook: (event: EventDto) => void;
}

export function EventCard({ event, nowMs, onBook }: EventCardProps) {
  const isSoldOut = event.seatsAvailable <= 0;
  const isStarted = Date.parse(event.startsAt) <= nowMs;
  const unavailableReason = isStarted ? 'Event started' : isSoldOut ? 'Sold out' : null;

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className="flex flex-col justify-between gap-4 rounded-md border border-border-subtle bg-surface-elevated p-4 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-text-primary">{event.name}</h2>
          <StatusBadge tone="neutral">{event.category}</StatusBadge>
          <span className="font-mono text-xs text-text-muted">{event.eventCode}</span>
        </div>

        <p className="text-sm text-text-secondary">
          {event.venue} · <span className="tabular-nums">{formatLocalDateTime(event.startsAt)}</span>
        </p>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold tabular-nums text-text-primary">
            {formatRupeesFromPaise(event.pricePaise)}
          </span>
          <span className="tabular-nums text-text-secondary">
            {event.seatsAvailable} seats left
          </span>
          {unavailableReason ? (
            <StatusBadge tone={isStarted ? 'warning' : 'error'}>{unavailableReason}</StatusBadge>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
        <Button
          type="button"
          disabled={Boolean(unavailableReason)}
          onClick={() => onBook(event)}
        >
          Book
        </Button>
      </div>
    </article>
  );
}

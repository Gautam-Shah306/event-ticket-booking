import { useRef, useState } from 'react';
import { useAuth } from '../../context/useAuth';
import type { BookingDto } from '../../types/api';
import { formatRupeesFromPaise } from '../../utils/format';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Dialog';
import { ErrorBanner } from '../ui/Feedback';

export interface ConfirmCancelDialogProps {
  booking: BookingDto;
  onClose: () => void;
  onCancelled: (updated: BookingDto) => void;
}

export function ConfirmCancelDialog({
  booking,
  onClose,
  onCancelled,
}: ConfirmCancelDialogProps) {
  const { api } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  async function handleConfirm() {
    if (inFlightRef.current || submitting) {
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);

    try {
      const updated = await api.cancelBooking(booking.id);
      onCancelled(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking');
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog open title="Cancel booking" onClose={onClose} busy={submitting}>
      <div className="space-y-4">
        <p className="text-sm text-text-secondary">
          Are you sure you want to cancel your booking for{' '}
          <span className="font-medium text-text-primary">{booking.event.name}</span> (
          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'},{' '}
          {formatRupeesFromPaise(booking.totalPricePaise)})?
        </p>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            Keep booking
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={submitting}
            onClick={() => void handleConfirm()}
          >
            {submitting ? 'Cancelling...' : 'Confirm cancellation'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

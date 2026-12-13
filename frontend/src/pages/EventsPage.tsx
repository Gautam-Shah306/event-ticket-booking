import { useEffect } from 'react';
import { useAuth } from '../context/useAuth';

export function EventsPage() {
  const { api } = useAuth();

  useEffect(() => {
    void api.listEvents().catch(() => undefined);
  }, [api]);

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Upcoming Events</h1>
    </section>
  );
}

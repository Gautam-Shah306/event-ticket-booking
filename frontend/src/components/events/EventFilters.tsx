import { useState, type FormEvent } from 'react';
import type { SearchEventsParams } from '../../types/api';
import { localDateToUtcRangeBoundary, rupeesInputToPaise } from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

export interface EventFiltersProps {
  loading?: boolean;
  onSearch: (params: SearchEventsParams) => void;
  onClear: () => void;
}

export function EventFilters({ loading = false, onSearch, onClear }: EventFiltersProps) {
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [minRupees, setMinRupees] = useState('');
  const [maxRupees, setMaxRupees] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params: SearchEventsParams = {
      name: name.trim() || undefined,
      venue: venue.trim() || undefined,
      category: category.trim() || undefined,
      from: localDateToUtcRangeBoundary(fromDate, 'start'),
      to: localDateToUtcRangeBoundary(toDate, 'end'),
      minPrice: rupeesInputToPaise(minRupees),
      maxPrice: rupeesInputToPaise(maxRupees),
    };

    const hasAny = Object.values(params).some((v) => v !== undefined);
    if (!hasAny) {
      onClear();
      return;
    }
    onSearch(params);
  }

  function handleClear() {
    setName('');
    setVenue('');
    setCategory('');
    setFromDate('');
    setToDate('');
    setMinRupees('');
    setMaxRupees('');
    onClear();
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Filter upcoming events"
      className="rounded-md border border-border-subtle bg-surface-secondary p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Name"
          type="text"
          placeholder="Search event name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Venue"
          type="text"
          placeholder="Venue"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
        />
        <Input
          label="Category"
          type="text"
          placeholder="e.g. concert"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <Input
            label="Min price (₹)"
            type="number"
            min={0}
            step="0.01"
            value={minRupees}
            onChange={(e) => setMinRupees(e.target.value)}
          />
          <Input
            label="Max price (₹)"
            type="number"
            min={0}
            step="0.01"
            value={maxRupees}
            onChange={(e) => setMaxRupees(e.target.value)}
          />
        </div>
        <Input
          label="From date"
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
        />
        <Input
          label="To date"
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" loading={loading}>
          Search
        </Button>
        <Button type="button" variant="secondary" disabled={loading} onClick={handleClear}>
          Clear filters
        </Button>
      </div>
    </form>
  );
}

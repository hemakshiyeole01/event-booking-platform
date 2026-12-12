import type { ChangeEvent } from 'react';
import type { Category, EventFilters } from '../types';

// Everything the form holds is text, exactly as typed
export interface FilterForm {
  name: string;
  venue: string;
  category: Category | '';
  startDate: string;
  endDate: string;
  minPrice: string; // rupees
  maxPrice: string; // rupees
}

export const EMPTY_FILTERS: FilterForm = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const toPaise = (rupees: string) => Math.round(Number(rupees) * 100);

// Converts the form into the API's filter object, leaving out anything left empty
export function toEventFilters(form: FilterForm): EventFilters {
  const filters: EventFilters = {};
  if (form.name.trim()) filters.name = form.name.trim();
  if (form.venue.trim()) filters.venue = form.venue.trim();
  if (form.category) filters.category = form.category;
  if (form.startDate) filters.startDate = form.startDate;
  if (form.endDate) filters.endDate = form.endDate;
  if (form.minPrice !== '' && Number.isFinite(Number(form.minPrice))) filters.minPrice = toPaise(form.minPrice);
  if (form.maxPrice !== '' && Number.isFinite(Number(form.maxPrice))) filters.maxPrice = toPaise(form.maxPrice);
  return filters;
}

interface Props {
  value: FilterForm;
  onChange: (value: FilterForm) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export default function SearchFilters({ value, onChange, onSubmit, onClear }: Props) {
  const set = (field: keyof FilterForm) => (event: ChangeEvent<HTMLInputElement>) =>
    onChange({ ...value, [field]: event.target.value });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="card p-3 text-ink sm:p-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className="input flex-1"
          placeholder="What are you looking for?"
          aria-label="Event name"
          value={value.name}
          onChange={set('name')}
        />
        <button type="submit" className="btn btn-primary sm:w-40">
          Search events
        </button>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-600 hover:text-ink">
          More filters
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <label htmlFor="venue" className="label">Venue or city</label>
            <input id="venue" className="input" placeholder="e.g. Mumbai" value={value.venue} onChange={set('venue')} />
          </div>
          <div>
            <label htmlFor="startDate" className="label">From</label>
            <input id="startDate" type="date" className="input" value={value.startDate} onChange={set('startDate')} />
          </div>
          <div>
            <label htmlFor="endDate" className="label">To</label>
            <input id="endDate" type="date" className="input" value={value.endDate} onChange={set('endDate')} />
          </div>
          <div>
            <label htmlFor="minPrice" className="label">Min price (₹)</label>
            <input id="minPrice" type="number" min={0} className="input" value={value.minPrice} onChange={set('minPrice')} />
          </div>
          <div>
            <label htmlFor="maxPrice" className="label">Max price (₹)</label>
            <input id="maxPrice" type="number" min={0} className="input" value={value.maxPrice} onChange={set('maxPrice')} />
          </div>
        </div>
        <button type="button" onClick={onClear} className="btn btn-ghost mt-3">
          Clear all filters
        </button>
      </details>
    </form>
  );
}
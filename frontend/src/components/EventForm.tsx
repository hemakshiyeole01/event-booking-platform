import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { eventsApi, getErrorMessage } from '../lib/api';
import { CATEGORY_META, CATEGORY_ORDER } from '../lib/format';
import type { Category, EventInput, EventItem } from '../types';

const IST = 'Asia/Kolkata';

// <input type="datetime-local"> has no time zone, so we always treat it as India time (IST, +05:30)
function toInputValue(iso: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: IST,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date(iso))
    .replace(' ', 'T'); // "2026-12-25 19:30" -> "2026-12-25T19:30"
}
const fromInputValue = (value: string) => new Date(`${value}:00+05:30`).toISOString();

// Everything the form holds is text, exactly as typed
interface FormValues {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  dateTime: string;
  priceRupees: string;
  totalSeats: string;
  imageUrl: string;
}

function initialValues(event?: EventItem): FormValues {
  if (!event) {
    return {
      eventCode: '',
      name: '',
      description: '',
      venue: '',
      category: 'concert',
      dateTime: '',
      priceRupees: '',
      totalSeats: '',
      imageUrl: '',
    };
  }
  return {
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    dateTime: toInputValue(event.dateTime),
    priceRupees: String(event.ticketPriceMinor / 100),
    totalSeats: String(event.totalSeats),
    imageUrl: event.imageUrl ?? '',
  };
}

interface Props {
  event?: EventItem; // present = edit, missing = create
  onClose: () => void;
  onSaved: (event: EventItem, action: 'created' | 'updated') => void;
}

export default function EventForm({ event, onClose, onSaved }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<FormValues>(() => initialValues(event));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const booked = event ? event.totalSeats - event.availableSeats : 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const set =
    (field: keyof FormValues) =>
    (change: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [field]: change.target.value }));

  async function handleSubmit(submit: FormEvent) {
    submit.preventDefault();
    setError('');
    setSaving(true);
    try {
      const input: EventInput = {
        eventCode: values.eventCode.trim(),
        name: values.name.trim(),
        description: values.description.trim(),
        venue: values.venue.trim(),
        category: values.category,
        dateTime: fromInputValue(values.dateTime),
        ticketPriceMinor: Math.round(Number(values.priceRupees) * 100), // rupees -> paise
        totalSeats: Number(values.totalSeats),
        imageUrl: values.imageUrl.trim() || null,
      };
      const saved = event ? await eventsApi.update(event.id, input) : await eventsApi.create(input);
      onSaved(saved, event ? 'updated' : 'created');
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(cancel) => {
        if (saving) cancel.preventDefault();
      }}
      onClick={(click) => {
        if (click.target === click.currentTarget && !saving) onClose();
      }}
      className="m-auto max-h-[92vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl bg-white p-0 text-ink backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold">{event ? 'Edit event' : 'Add event'}</h2>
          <button
            type="button"
            className="btn btn-ghost px-3 py-1.5"
            aria-label="Close"
            onClick={onClose}
            disabled={saving}
          >
            ✕
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="eventCode" className="label">Event code</label>
            <input
              id="eventCode"
              className="input"
              required
              placeholder="e.g. MUS-NCPA-001"
              value={values.eventCode}
              onChange={set('eventCode')}
            />
            <p className="mt-1 text-xs text-slate-500">Unique. Letters, numbers and hyphens.</p>
          </div>

          <div>
            <label htmlFor="category" className="label">Category</label>
            <select id="category" className="input" value={values.category} onChange={set('category')}>
              {CATEGORY_ORDER.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_META[category].label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="name" className="label">Event name</label>
            <input id="name" className="input" required value={values.name} onChange={set('name')} />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="venue" className="label">Venue</label>
            <input
              id="venue"
              className="input"
              required
              placeholder="e.g. NCPA, Nariman Point, Mumbai"
              value={values.venue}
              onChange={set('venue')}
            />
          </div>

          <div>
            <label htmlFor="dateTime" className="label">Date and time (India time)</label>
            <input
              id="dateTime"
              type="datetime-local"
              className="input"
              required
              value={values.dateTime}
              onChange={set('dateTime')}
            />
          </div>

          <div>
            <label htmlFor="price" className="label">Ticket price (₹)</label>
            <input
              id="price"
              type="number"
              min={0}
              step="0.01"
              className="input"
              required
              placeholder="0 for a free event"
              value={values.priceRupees}
              onChange={set('priceRupees')}
            />
          </div>

          <div>
            <label htmlFor="totalSeats" className="label">Total seats</label>
            <input
              id="totalSeats"
              type="number"
              min={1}
              step={1}
              className="input"
              required
              value={values.totalSeats}
              onChange={set('totalSeats')}
            />
            {event && (
              <p className="mt-1 text-xs text-slate-500">
                {booked} seats are already booked, so the total cannot go below that.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="imageUrl" className="label">Image URL (optional)</label>
            <input
              id="imageUrl"
              type="url"
              className="input"
              placeholder="https://…"
              value={values.imageUrl}
              onChange={set('imageUrl')}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="description" className="label">Description</label>
            <textarea
              id="description"
              className="input min-h-28"
              required
              minLength={10}
              value={values.description}
              onChange={set('description')}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : event ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
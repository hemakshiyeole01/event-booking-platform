import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BookingPanel from '../components/BookingPanel';
import { eventsApi, getErrorMessage, isNotFoundError } from '../lib/api';
import { CATEGORY_META, formatDateTime, getEventStatus } from '../lib/format';
import type { EventItem } from '../types';

export default function EventDetails() {
  const { id } = useParams();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  // First load: shows the loading skeleton and handles errors
  useEffect(() => {
    if (!id) return;
    let ignore = false;
    setLoading(true);
    setError('');
    setNotFound(false);
    eventsApi
      .get(id)
      .then((data) => {
        if (!ignore) setEvent(data);
      })
      .catch((err) => {
        if (ignore) return;
        if (isNotFoundError(err)) setNotFound(true);
        else setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  // After a booking attempt: quietly fetch the latest seats; keep the old data if it fails
  const refresh = useCallback(() => {
    if (!id) return;
    eventsApi
      .get(id)
      .then(setEvent)
      .catch(() => undefined);
  }, [id]);

  if (loading) {
    return (
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_22rem]">
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
        <div className="h-72 animate-pulse rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (notFound || error || !event) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="text-2xl font-bold">{notFound ? 'Event not found' : 'Could not load this event'}</h1>
        <p className="mt-2 text-slate-500">
          {notFound ? 'It may have been removed or the link is wrong.' : error}
        </p>
        <Link to="/" className="btn btn-primary mt-6">
          Back to events
        </Link>
      </div>
    );
  }

  const meta = CATEGORY_META[event.category];
  const status = getEventStatus(event);
  const soldPercent = Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`;

  return (
    <div className="container-page py-8">
      <nav className="mb-4 text-sm text-slate-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600">
          Events
        </Link>{' '}
        / {meta.label} / <span className="text-ink">{event.name}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${meta.chip}`}>
              {meta.icon} {meta.label}
            </span>
            {status === 'soldOut' && <span className="chip bg-red-600 text-white">Sold out</span>}
            {status === 'started' && <span className="chip bg-slate-700 text-white">Started</span>}
            {status === 'low' && <span className="chip bg-amber-500 text-white">Only {event.availableSeats} left</span>}
          </div>

          <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">{event.name}</h1>
          <p className="mt-2 text-slate-600">{formatDateTime(event.dateTime)}</p>

          <div className={`relative mt-6 h-56 overflow-hidden rounded-xl bg-gradient-to-br sm:h-80 ${meta.gradient}`}>
            {event.imageUrl ? (
              <img src={event.imageUrl} alt={event.name} className="h-full w-full object-cover" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-7xl" aria-hidden>
                {meta.icon}
              </span>
            )}
          </div>

          <section className="mt-8">
            <h2 className="text-lg font-bold">About this event</h2>
            <p className="mt-2 leading-relaxed text-slate-600">{event.description}</p>
          </section>

          <section className="card mt-8 grid gap-5 p-5 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-500">Date &amp; time</h3>
              <p className="mt-1">{formatDateTime(event.dateTime)}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-500">Venue</h3>
              <p className="mt-1">{event.venue}</p>
              <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brand-600 hover:underline">
                View on map ↗
              </a>
            </div>
            <div className="sm:col-span-2">
              <h3 className="text-sm font-semibold text-slate-500">Availability</h3>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${soldPercent}%` }} />
              </div>
              <p className="mt-1.5 text-sm text-slate-500">
                {event.availableSeats} of {event.totalSeats} seats left · Event code {event.eventCode}
              </p>
            </div>
          </section>
        </div>

        <aside>
          <div className="lg:sticky lg:top-24">
            <BookingPanel event={event} onChanged={refresh} />
          </div>
        </aside>
      </div>
    </div>
  );
}
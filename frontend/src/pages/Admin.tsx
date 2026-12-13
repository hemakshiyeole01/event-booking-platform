import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import EventForm from '../components/EventForm';
import { eventsApi, getErrorMessage } from '../lib/api';
import { CATEGORY_META, formatDateTime, formatPrice, getEventStatus } from '../lib/format';
import type { EventStatus } from '../lib/format';
import type { EventItem, EventStats } from '../types';

type Tab = 'upcoming' | 'past' | 'all';

const STATUS_CHIP: Record<EventStatus, { label: string; className: string }> = {
  available: { label: 'On sale', className: 'bg-emerald-50 text-emerald-700' },
  low: { label: 'Low availability', className: 'bg-amber-50 text-amber-700' },
  soldOut: { label: 'Sold out', className: 'bg-red-50 text-red-700' },
  started: { label: 'Past', className: 'bg-slate-100 text-slate-600' },
};

const time = (iso: string) => new Date(iso).getTime();
const number = (value: number) => value.toLocaleString('en-IN');

// The table needs every event (past ones too) and the dashboard numbers
async function fetchAll() {
  const [events, stats] = await Promise.all([eventsApi.list(true), eventsApi.stats()]);
  return { events, stats };
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-extrabold">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function Admin() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stats, setStats] = useState<EventStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [tab, setTab] = useState<Tab>('upcoming');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');

  const [formTarget, setFormTarget] = useState<EventItem | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    fetchAll()
      .then((data) => {
        if (ignore) return;
        setEvents(data.events);
        setStats(data.stats);
      })
      .catch((err) => {
        if (!ignore) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  // Quiet reload after a change: no loading skeleton
  async function refresh() {
    try {
      const data = await fetchAll();
      setEvents(data.events);
      setStats(data.stats);
    } catch {
      /* keep showing the last known data */
    }
  }

  function closeDialogs() {
    setDeleteTarget(null);
    setSeatTarget(null);
    setSeatsToAdd('');
    setDialogError('');
  }

  function handleSaved(saved: EventItem, action: 'created' | 'updated') {
    setFormTarget(null);
    setNotice(`"${saved.name}" was ${action}.`);
    void refresh();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setDialogError('');
    try {
      await eventsApi.remove(deleteTarget.id);
      setNotice(`"${deleteTarget.name}" was deleted.`);
      closeDialogs();
      await refresh();
    } catch (err) {
      setDialogError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirmAddSeats() {
    if (!seatTarget) return;
    const seats = Number(seatsToAdd);
    if (!Number.isInteger(seats) || seats < 1) {
      setDialogError('Enter a whole number of seats, at least 1');
      return;
    }
    setBusy(true);
    setDialogError('');
    try {
      await eventsApi.addSeats(seatTarget.id, seats);
      setNotice(`Added ${seats} seats to "${seatTarget.name}".`);
      closeDialogs();
      await refresh();
    } catch (err) {
      setDialogError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Upcoming soonest first, past most recent first
  const { upcoming, past } = useMemo(() => {
    const now = new Date();
    const isPast = (event: EventItem) => getEventStatus(event, now) === 'started';
    return {
      upcoming: events.filter((event) => !isPast(event)).sort((a, b) => time(a.dateTime) - time(b.dateTime)),
      past: events.filter(isPast).sort((a, b) => time(b.dateTime) - time(a.dateTime)),
    };
  }, [events]);

  const base = tab === 'upcoming' ? upcoming : tab === 'past' ? past : [...upcoming, ...past];
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? base.filter((event) => [event.name, event.eventCode, event.venue].some((text) => text.toLowerCase().includes(needle)))
    : base;

  const fillRate = stats && stats.totalSeats > 0 ? Math.round((stats.ticketsSold / stats.totalSeats) * 100) : 0;
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
    { key: 'past', label: 'Past', count: past.length },
    { key: 'all', label: 'All', count: events.length },
  ];

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Admin dashboard</h1>
          <p className="mt-1 text-slate-600">Manage events, seats and availability.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setFormTarget('new')}>
          + Add event
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-start justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{notice}</span>
          <button className="font-semibold" aria-label="Dismiss" onClick={() => setNotice('')}>
            ✕
          </button>
        </div>
      )}

      {error ? (
        <div role="alert" className="card mt-6 flex flex-col items-start gap-3 border-red-200 bg-red-50 p-5 text-red-700">
          <p>{error}</p>
          <button className="btn btn-outline" onClick={() => setReloadKey((key) => key + 1)}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stats ? (
              <>
                <StatCard label="Total events" value={number(stats.totalEvents)} hint={`${stats.upcomingEvents} upcoming`} />
                <StatCard label="Tickets sold" value={number(stats.ticketsSold)} hint={`of ${number(stats.totalSeats)} seats`} />
                <StatCard label="Seats available" value={number(stats.seatsAvailable)} />
                <StatCard label="Fill rate" value={`${fillRate}%`} hint="Sold seats across all events" />
              </>
            ) : (
              Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="card h-28 animate-pulse bg-slate-100" />
              ))
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2" role="tablist">
              {tabs.map(({ key, label, count }) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                    tab === key
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-line bg-white text-slate-700 hover:border-brand-500'
                  }`}
                >
                  {label} ({count})
                </button>
              ))}
            </div>
            <input
              className="input w-full sm:w-72"
              placeholder="Search name, code or venue"
              aria-label="Search events"
              value={query}
              onChange={(change) => setQuery(change.target.value)}
            />
          </div>

          <div className="card mt-4 overflow-x-auto">
            {loading ? (
              <div className="h-64 animate-pulse bg-slate-100" />
            ) : rows.length === 0 ? (
              <p className="px-6 py-14 text-center text-slate-500">No events to show here.</p>
            ) : (
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Event</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Date &amp; venue</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Sold / capacity</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((event) => {
                    const meta = CATEGORY_META[event.category];
                    const status = getEventStatus(event);
                    const chip = STATUS_CHIP[status];
                    const sold = event.totalSeats - event.availableSeats;
                    const percent = Math.round((sold / event.totalSeats) * 100);
                    return (
                      <tr key={event.id} className="border-t border-line align-top">
                        <td className="px-4 py-3">
                          <p className="font-semibold">{event.name}</p>
                          <p className="text-xs text-slate-500">{event.eventCode}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`chip ${meta.chip}`}>{meta.label}</span>
                        </td>
                        <td className="px-4 py-3">
                          <p>{formatDateTime(event.dateTime)}</p>
                          <p className="text-xs text-slate-500">{event.venue}</p>
                        </td>
                        <td className="px-4 py-3">{formatPrice(event.ticketPriceMinor, event.currencyCode)}</td>
                        <td className="w-44 px-4 py-3">
                          <p>
                            {number(sold)} / {number(event.totalSeats)}
                          </p>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`chip ${chip.className}`}>{chip.label}</span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            <button
                              className="btn btn-outline px-3 py-1.5"
                              aria-label={`Edit ${event.name}`}
                              onClick={() => setFormTarget(event)}
                            >
                              Edit
                            </button>
                            {status !== 'started' && (
                              <button
                                className="btn btn-outline px-3 py-1.5"
                                aria-label={`Add seats to ${event.name}`}
                                onClick={() => setSeatTarget(event)}
                              >
                                Add seats
                              </button>
                            )}
                            <button
                              className="btn btn-danger px-3 py-1.5"
                              aria-label={`Delete ${event.name}`}
                              onClick={() => setDeleteTarget(event)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {formTarget && (
        <EventForm
          event={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
          onSaved={handleSaved}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this event?"
          message={`"${deleteTarget.name}" will be removed from the site. Existing bookings are kept in users' history.`}
          confirmLabel="Delete event"
          cancelLabel="Keep event"
          busy={busy}
          error={dialogError}
          onConfirm={confirmDelete}
          onClose={closeDialogs}
        />
      )}

      {seatTarget && (
        <ConfirmDialog
          tone="primary"
          title="Add seats"
          message={`"${seatTarget.name}" has ${number(seatTarget.availableSeats)} of ${number(seatTarget.totalSeats)} seats available.`}
          confirmLabel="Add seats"
          cancelLabel="Cancel"
          busy={busy}
          error={dialogError}
          onConfirm={confirmAddSeats}
          onClose={closeDialogs}
        >
          <label htmlFor="seatsToAdd" className="label">
            Seats to add
          </label>
          <input
            id="seatsToAdd"
            type="number"
            min={1}
            step={1}
            className="input"
            autoFocus
            value={seatsToAdd}
            onChange={(change) => setSeatsToAdd(change.target.value)}
          />
        </ConfirmDialog>
      )}
    </div>
  );
}
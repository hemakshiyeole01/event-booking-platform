import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingCard from '../components/BookingCard';
import ConfirmDialog from '../components/ConfirmDialog';
import { bookingsApi, getErrorMessage } from '../lib/api';
import { bookingRef, getBookingState } from '../lib/format';
import type { BookingState } from '../lib/format';
import type { Booking } from '../types';

const time = (iso: string) => new Date(iso).getTime();

// Splits bookings into the three tabs and sorts each one
function groupBookings(bookings: Booking[]): Record<BookingState, Booking[]> {
  const groups: Record<BookingState, Booking[]> = { upcoming: [], past: [], cancelled: [] };
  for (const booking of bookings) groups[getBookingState(booking)].push(booking);

  groups.upcoming.sort((a, b) => time(a.event.dateTime) - time(b.event.dateTime)); // soonest first
  groups.past.sort((a, b) => time(b.event.dateTime) - time(a.event.dateTime)); // most recent first
  groups.cancelled.sort((a, b) => time(b.cancelledAt ?? b.bookedAt) - time(a.cancelledAt ?? a.bookedAt));
  return groups;
}

const TABS: { key: BookingState; label: string }[] = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
];

const EMPTY_TEXT: Record<BookingState, string> = {
  upcoming: 'You have no upcoming bookings.',
  past: 'Events you have attended will show up here.',
  cancelled: 'You have not cancelled any bookings.',
};

export default function MyBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<BookingState>('upcoming');

  const [cancelling, setCancelling] = useState<Booking | null>(null); // booking in the confirm popup
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError('');
    bookingsApi
      .mine()
      .then((data) => {
        if (!ignore) setBookings(data);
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

  function closeDialog() {
    setCancelling(null);
    setCancelError('');
  }

  async function confirmCancel() {
    if (!cancelling) return;
    setCancelBusy(true);
    setCancelError('');
    try {
      const updated = await bookingsApi.cancel(cancelling.id);
      setBookings((all) => all.map((booking) => (booking.id === updated.id ? updated : booking)));
      setNotice(
        `Booking ${bookingRef(updated.id)} cancelled. ${updated.tickets} ${
          updated.tickets === 1 ? 'ticket was' : 'tickets were'
        } released.`,
      );
      closeDialog();
    } catch (err) {
      setCancelError(getErrorMessage(err));
      // The booking may have changed on the server (e.g. the event just started): reload quietly
      bookingsApi.mine().then(setBookings).catch(() => undefined);
    } finally {
      setCancelBusy(false);
    }
  }

  const groups = groupBookings(bookings);
  const visible = groups[tab];

  return (
    <div className="container-page py-8">
      <h1 className="text-3xl font-extrabold">My bookings</h1>
      <p className="mt-1 text-slate-600">Everything you have booked, in one place.</p>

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

      <div className="mt-6 flex gap-6 border-b border-line" role="tablist">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-1 pb-3 text-sm font-semibold transition-colors ${
              tab === key
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-ink'
            }`}
          >
            {label}{' '}
            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {groups[key].length}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        {error ? (
          <div role="alert" className="card flex flex-col items-start gap-3 border-red-200 bg-red-50 p-5 text-red-700">
            <p>{error}</p>
            <button className="btn btn-outline" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="card h-40 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="card px-6 py-14 text-center">
            <p className="text-lg font-semibold">{EMPTY_TEXT[tab]}</p>
            <Link to="/" className="btn btn-primary mt-5">
              Browse events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {visible.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onCancel={setCancelling} />
            ))}
          </div>
        )}
      </div>

      {cancelling && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`${cancelling.tickets} ${cancelling.tickets === 1 ? 'ticket' : 'tickets'} for "${cancelling.event.name}" will be released. This cannot be undone.`}
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep booking"
          busy={cancelBusy}
          error={cancelError}
          onConfirm={confirmCancel}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
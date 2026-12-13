import { Link } from 'react-router-dom';
import {
  bookingRef,
  CATEGORY_META,
  formatDate,
  formatDateTime,
  formatPrice,
  getBookingState,
} from '../lib/format';
import type { BookingState } from '../lib/format';
import type { Booking } from '../types';

const STATE_BADGE: Record<BookingState, { label: string; className: string }> = {
  upcoming: { label: 'Confirmed', className: 'bg-emerald-50 text-emerald-700' },
  past: { label: 'Completed', className: 'bg-slate-100 text-slate-600' },
  cancelled: { label: 'Cancelled', className: 'bg-red-50 text-red-700' },
};

interface Props {
  booking: Booking;
  onCancel: (booking: Booking) => void;
}

export default function BookingCard({ booking, onCancel }: Props) {
  const { event } = booking;
  const meta = CATEGORY_META[event.category];
  const state = getBookingState(booking);
  const badge = STATE_BADGE[state];

  return (
    <article className="card overflow-hidden sm:flex">
      <div
        className={`flex h-28 items-center justify-center bg-gradient-to-br text-4xl sm:h-auto sm:w-40 sm:shrink-0 ${meta.gradient}`}
      >
        {event.imageUrl ? (
          <img src={event.imageUrl} alt={event.name} className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden>{meta.icon}</span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4 sm:flex-row sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${meta.chip}`}>{meta.label}</span>
            <span className={`chip ${badge.className}`}>{badge.label}</span>
          </div>

          <h3 className="text-lg font-semibold leading-snug">
            <Link to={`/events/${event.id}`} className="hover:text-brand-600">
              {event.name}
            </Link>
          </h3>
          <p className="text-sm text-slate-600">{formatDateTime(event.dateTime)}</p>
          <p className="text-sm text-slate-600">{event.venue}</p>

          <p className="pt-1 text-sm">
            <span className="font-semibold">
              {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
              {formatPrice(booking.totalPriceMinor, booking.currencyCode)}
            </span>
            {booking.tickets > 1 && booking.ticketPriceAtBookingMinor > 0 && (
              <span className="text-slate-500">
                {' '}
                ({formatPrice(booking.ticketPriceAtBookingMinor, booking.currencyCode)} each)
              </span>
            )}
          </p>

          <p className="text-xs text-slate-500">
            Ref {bookingRef(booking.id)} · Booked on {formatDate(booking.bookedAt)}
            {booking.cancelledAt && ` · Cancelled on ${formatDate(booking.cancelledAt)}`}
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-stretch">
          {state === 'upcoming' && (
            <button className="btn btn-danger" onClick={() => onCancel(booking)}>
              Cancel booking
            </button>
          )}
          <Link to={`/events/${event.id}`} className="btn btn-outline">
            View event
          </Link>
        </div>
      </div>
    </article>
  );
}
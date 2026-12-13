import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi, getErrorMessage } from '../lib/api';
import { bookingRef, formatPrice, getEventStatus } from '../lib/format';
import type { Booking, EventItem } from '../types';

interface Props {
  event: EventItem;
  // Called after every booking attempt so the page reloads the latest seat count
  onChanged: () => void;
}

export default function BookingPanel({ event, onChanged }: Props) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Booking | null>(null);

  const status = getEventStatus(event);
  const canBook = status === 'available' || status === 'low';
  const max = Math.max(event.availableSeats, 1);

  // Derived, so the number can never exceed the seats left, even after a refresh
  const quantity = Math.min(Math.max(tickets, 1), max);
  const total = event.ticketPriceMinor * quantity;
  const priceText = formatPrice(event.ticketPriceMinor, event.currencyCode);

  function handleTyped(change: ChangeEvent<HTMLInputElement>) {
    const typed = Math.floor(Number(change.target.value));
    if (Number.isFinite(typed)) setTickets(Math.min(Math.max(typed, 1), max));
  }

  async function handleBook() {
    setError('');
    setConfirmed(null);
    setSubmitting(true);
    try {
      const booking = await bookingsApi.book(event.id, quantity);
      setConfirmed(booking);
      setTickets(1);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
      onChanged();
    }
  }

  const buttonLabel = submitting
    ? 'Booking…'
    : status === 'soldOut'
      ? 'Sold out'
      : status === 'started'
        ? 'Event started'
        : `Book ${quantity} ${quantity === 1 ? 'ticket' : 'tickets'} · ${formatPrice(total, event.currencyCode)}`;

  return (
    <div className="card p-5">
      <h2 className="text-lg font-bold">Ticket selection</h2>

      <div className="mt-3 flex items-baseline justify-between">
        <span className="text-slate-500">Price per ticket</span>
        <span className="text-xl font-bold">{priceText}</span>
      </div>

      {canBook ? (
        <>
          <div className="mt-5">
            <label htmlFor="tickets" className="label">
              Tickets
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-outline h-10 w-10 px-0 py-0"
                aria-label="Fewer tickets"
                disabled={quantity <= 1}
                onClick={() => setTickets(quantity - 1)}
              >
                −
              </button>
              <input
                id="tickets"
                type="number"
                min={1}
                max={max}
                className="input w-24 text-center"
                value={quantity}
                onChange={handleTyped}
              />
              <button
                type="button"
                className="btn btn-outline h-10 w-10 px-0 py-0"
                aria-label="More tickets"
                disabled={quantity >= max}
                onClick={() => setTickets(quantity + 1)}
              >
                +
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">{event.availableSeats} seats available</p>
          </div>

          <dl className="mt-5 text-sm">
            <div className="flex justify-between text-slate-600">
              <dt>
                {quantity} × {priceText}
              </dt>
              <dd>{formatPrice(total, event.currencyCode)}</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatPrice(total, event.currencyCode)}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
          {status === 'soldOut'
            ? 'This event is sold out.'
            : 'This event has already started and can no longer be booked.'}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <button className="btn btn-primary mt-5 w-full" disabled={!canBook || submitting} onClick={handleBook}>
        {buttonLabel}
      </button>

      {confirmed && (
        <div role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <p className="font-semibold">Booking confirmed!</p>
          <p>
            {confirmed.tickets} {confirmed.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
            {formatPrice(confirmed.totalPriceMinor, confirmed.currencyCode)} · Ref {bookingRef(confirmed.id)}
          </p>
          <Link to="/my-bookings" className="mt-1 inline-block font-semibold underline">
            View my bookings
          </Link>
        </div>
      )}
    </div>
  );
}
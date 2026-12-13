import { Link } from 'react-router-dom';
import { CATEGORY_META, formatDateTime, formatPrice, getEventStatus } from '../lib/format';
import type { EventStatus } from '../lib/format';
import type { EventItem } from '../types';

const BADGE_STYLE: Record<Exclude<EventStatus, 'available'>, string> = {
  soldOut: 'bg-red-600 text-white',
  low: 'bg-amber-500 text-white',
  started: 'bg-slate-700 text-white',
};

function StatusBadge({ status, seats }: { status: EventStatus; seats: number }) {
  if (status === 'available') return null;
  const label = status === 'soldOut' ? 'Sold out' : status === 'low' ? `Only ${seats} left` : 'Started';
  return (
    <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold ${BADGE_STYLE[status]}`}>
      {label}
    </span>
  );
}

interface Props {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export default function EventCard({ event, onBook }: Props) {
  const meta = CATEGORY_META[event.category];
  const status = getEventStatus(event);
  const canBook = status === 'available' || status === 'low';

  return (
    <article className="card flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      {/* Everything above the footer opens the details page */}
      <Link to={`/events/${event.id}`} className="flex flex-1 flex-col">
        <div className={`relative h-40 bg-gradient-to-br ${meta.gradient}`}>
          {event.imageUrl ? (
            <img src={event.imageUrl} alt={event.name} loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-5xl" aria-hidden>
              {meta.icon}
            </span>
          )}
          <StatusBadge status={status} seats={event.availableSeats} />
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4">
          <span className={`chip self-start ${meta.chip}`}>{meta.label}</span>
          <h3 className="font-semibold leading-snug">{event.name}</h3>
          <p className="text-sm text-slate-500">{event.venue}</p>
          <p className="text-sm text-slate-500">{formatDateTime(event.dateTime)}</p>
        </div>
      </Link>

      <div className="flex items-center justify-between border-t border-line px-4 py-3">
        <span className="font-bold">{formatPrice(event.ticketPriceMinor, event.currencyCode)}</span>
        {canBook ? (
          <button
            className="btn btn-primary"
            aria-label={`Book tickets for ${event.name}`}
            onClick={() => onBook(event)}
          >
            Book
          </button>
        ) : (
          <button className="btn btn-outline" disabled>
            {status === 'soldOut' ? 'Sold out' : 'Started'}
          </button>
        )}
      </div>
    </article>
  );
}
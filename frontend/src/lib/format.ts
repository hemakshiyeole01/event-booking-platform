import type { Booking, Category, EventItem } from '../types';

// Prices arrive in paise: 150000 -> "₹1,500". Zero shows as "Free".
export function formatPrice(minor: number, currency = 'INR'): string {
  if (minor === 0) return 'Free';
  const whole = minor % 100 === 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100);
}

// Always shown in India time, so every visitor sees the same event time
const TIME_ZONE = 'Asia/Kolkata';

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

// Label, icon, placeholder gradient and chip colours for each category
export const CATEGORY_META: Record<
  Category,
  { label: string; icon: string; gradient: string; chip: string }
> = {
  concert: {
    label: 'Music & Concerts',
    icon: '🎵',
    gradient: 'from-orange-500 to-rose-600',
    chip: 'bg-brand-50 text-brand-700',
  },
  theatre: {
    label: 'Theatre & Drama',
    icon: '🎭',
    gradient: 'from-emerald-600 to-teal-800',
    chip: 'bg-emerald-50 text-emerald-700',
  },
  conference: {
    label: 'Conferences',
    icon: '💡',
    gradient: 'from-slate-600 to-indigo-900',
    chip: 'bg-indigo-50 text-indigo-700',
  },
  sports: {
    label: 'Sports',
    icon: '🏟️',
    gradient: 'from-sky-500 to-blue-800',
    chip: 'bg-sky-50 text-sky-700',
  },
  exhibition: {
    label: 'Exhibitions',
    icon: '🖼️',
    gradient: 'from-amber-500 to-orange-700',
    chip: 'bg-amber-50 text-amber-700',
  },
};

export const CATEGORY_ORDER: Category[] = ['concert', 'theatre', 'conference', 'sports', 'exhibition'];

export type EventStatus = 'started' | 'soldOut' | 'low' | 'available';

// "Only N left" appears at or below this many seats
export const LOW_SEATS_THRESHOLD = 10;

// One place decides what an event "is" right now: started, sold out, nearly full or open
export function getEventStatus(
  event: Pick<EventItem, 'dateTime' | 'availableSeats'>,
  now = new Date(),
): EventStatus {
  if (new Date(event.dateTime) <= now) return 'started';
  if (event.availableSeats === 0) return 'soldOut';
  if (event.availableSeats <= LOW_SEATS_THRESHOLD) return 'low';
  return 'available';
}

// Short, readable booking reference shown to users, e.g. "3F9A1C2B"
export const bookingRef = (id: string) => id.slice(0, 8).toUpperCase();

export type BookingState = 'upcoming' | 'past' | 'cancelled';

// Where a booking belongs: cancelled, still ahead of us, or already over
export function getBookingState(
  booking: Pick<Booking, 'status' | 'event'>,
  now = new Date(),
): BookingState {
  if (booking.status === 'CANCELLED') return 'cancelled';
  return new Date(booking.event.dateTime) > now ? 'upcoming' : 'past';
}
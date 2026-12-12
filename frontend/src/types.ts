export type Role = 'USER' | 'ADMIN';
export type Category = 'concert' | 'theatre' | 'conference' | 'sports' | 'exhibition';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

// Named EventItem so it never clashes with the browser's built-in Event type
export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  dateTime: string; // ISO string
  ticketPriceMinor: number; // paise
  currencyCode: string;
  totalSeats: number;
  availableSeats: number;
  imageUrl: string | null;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBookingMinor: number;
  totalPriceMinor: number;
  currencyCode: string;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: EventItem;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface EventStats {
  totalEvents: number;
  upcomingEvents: number;
  totalSeats: number;
  seatsAvailable: number;
  ticketsSold: number;
}

// Body for creating or updating an event (price in paise)
export interface EventInput {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  dateTime: string;
  ticketPriceMinor: number;
  totalSeats: number;
  imageUrl?: string | null;
}

export interface EventFilters {
  name?: string;
  venue?: string;
  category?: Category;
  startDate?: string;
  endDate?: string;
  minPrice?: number; // paise
  maxPrice?: number; // paise
}